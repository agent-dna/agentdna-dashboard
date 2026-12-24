import "server-only";

import { cache } from "react";
import { z } from "zod";

import type { RiskKey } from "@/config/checks";
import { getAccount } from "@/lib/api/account";
import { type ActivityGraph, getActivityGraph } from "@/lib/api/activity";
import { apiGet } from "@/lib/api/client";
import { type Intent, intentSchema } from "@/lib/api/intents";
import { getNow } from "@/lib/api/now";
import { getAllPages, listOf } from "@/lib/api/pages";
import { getPeople, nameOfDid, type Person, personByDid } from "@/lib/api/people";
import { type AgentRecord, getAgentRecords } from "@/lib/api/registry";
import {
  checkCounts,
  getThreatsSince,
  groupThreats,
  severityCounts,
  type Threat,
} from "@/lib/api/threats";
import type { ApiResult } from "@/lib/api/types";
import { shortenId } from "@/lib/format";
import { allTimeOf, countPerSlot, type PeriodTimes, slotLabels, timesOf } from "@/lib/ranges";
import type { AgentRangeKey, RangeKey } from "@/lib/routes";

const MINUTE = 60_000;

export type SeverityCounts = Record<RiskKey, number>;

/** An app the agent called in the range. */
export type AgentApp = { id: string; name: string; calls: number };

export type Agent = {
  /** Its DID. Names are not unique. */
  id: string;
  name: string;
  /** The person who deployed it. `null` when the API doesn't say. */
  owner: string | null;
  createdAt: string;
  isRevoked: boolean;
  /** Its current policy as it was uploaded. Empty when it has none. */
  policy: string;
  /** Since it was created, in percent: its interactions without an incident. */
  score: number;
  totalInteractions: number;
  totalIncidents: number;
  /** It took part in an intent in the range. */
  ran: boolean;
  /** Most called first. */
  apps: AgentApp[];
  /** Calls to apps, and incidents, in the range. */
  calls: number;
  incidents: number;
  bySeverity: SeverityCounts;
};

export type FleetReport = {
  /** Of every caller, like on the Incidents page. */
  incidents: number;
  bySeverity: SeverityCounts;
  previous: { agents: number; incidents: number; criticalIncidents: number };
  /** Critical incidents per day, or per hour for 24h, oldest first. */
  criticalPerSlot: { label: string; count: number }[];
  /** The five agents with the most incidents, by the check that stopped the call. */
  topAgents: {
    id: string;
    name: string;
    incidents: number;
    byCheck: ReturnType<typeof checkCounts>;
  }[];
};

/** Most app calls first. */
export type AgentList = { agents: Agent[]; report: FleetReport; canManage: boolean };

export function toAgents({
  records,
  graph,
  revokedIds,
  people,
  threats,
}: {
  records: readonly AgentRecord[];
  graph: ActivityGraph;
  revokedIds: ReadonlySet<string>;
  people: readonly Person[];
  /** Only those of the range. */
  threats: readonly Threat[];
}): Agent[] {
  const personOf = personByDid(people);
  const ran = new Set(graph.agents.map(({ agentDID }) => agentDID));
  const appNames = new Map(graph.apps.map(({ appDID, appName }) => [appDID, appName]));
  const incidentsOf = new Map(groupThreats(threats, ({ from }) => from.did));

  return records
    .map((record): Agent => {
      const incidents = incidentsOf.get(record.agentID) ?? [];
      const apps = graph.agentAppEdges
        .filter(({ from }) => from === record.agentID)
        .map(({ to, count }) => ({ id: to, name: appNames.get(to) || shortenId(to), calls: count }))
        .sort((a, b) => b.calls - a.calls);
      return {
        id: record.agentID,
        name: record.agentName || shortenId(record.agentID),
        owner: record.deployer ? nameOfDid(personOf(record.deployer), record.deployer) : null,
        createdAt: record.createdAt,
        isRevoked: revokedIds.has(record.agentID),
        policy: record.policy,
        score: record.score,
        totalInteractions: record.totalInteractions,
        totalIncidents: record.totalThreats,
        ran: ran.has(record.agentID),
        apps,
        calls: apps.reduce((sum, { calls }) => sum + calls, 0),
        incidents: incidents.length,
        bySeverity: severityCounts(incidents),
      };
    })
    .sort((a, b) => b.calls - a.calls || a.name.localeCompare(b.name));
}

export function toFleetReport(
  agents: readonly Agent[],
  /** Of the range and the period before it. */
  threats: readonly Threat[],
  times: PeriodTimes,
): FleetReport {
  const current = threats.filter(({ time }) => time >= times.start);
  const before = threats.filter(({ time }) => time < times.start);
  const isCritical = ({ severity }: Threat) => severity === "C";
  const nameOf = new Map(agents.map(({ id, name }) => [id, name]));
  const counts = countPerSlot(
    times,
    current.filter(isCritical).map(({ time }) => time),
  );
  return {
    incidents: current.length,
    bySeverity: severityCounts(current),
    previous: {
      agents: agents.filter(({ createdAt }) => Date.parse(createdAt) < times.start).length,
      incidents: before.length,
      criticalIncidents: before.filter(isCritical).length,
    },
    criticalPerSlot: slotLabels(times).map(({ label }, i) => ({ label, count: counts[i] ?? 0 })),
    topAgents: groupThreats(current, ({ from }) => from.did)
      .flatMap(([id, group]) => {
        const name = nameOf.get(id);
        return name === undefined
          ? []
          : [{ id, name, incidents: group.length, byCheck: checkCounts(group) }];
      })
      .slice(0, 5),
  };
}

/** What both functions below need. `cache`: a page asks once, however many parts use it. */
const loadFleet = cache(async (range: AgentRangeKey) => {
  const now = await getNow();
  const times = range === "all" ? allTimeOf([0], now) : timesOf({ range }, now);
  const [records, graph, everything, people, threats, account] = await Promise.all([
    getAgentRecords(),
    getActivityGraph(range),
    // The list doesn't say which agents are revoked. This does, for agents that ever ran.
    getActivityGraph("all"),
    getPeople(),
    getThreatsSince(times.previousStart),
    getAccount(),
  ]);
  if (!records.ok) return records;
  if (!graph.ok) return graph;
  if (!everything.ok) return everything;
  if (!threats.ok) return threats;
  const agents = toAgents({
    records: records.data.items,
    graph: graph.data,
    revokedIds: new Set(
      everything.data.agents.filter(({ revoked }) => revoked).map(({ agentDID }) => agentDID),
    ),
    // Without it owners show as DIDs.
    people: people.ok ? people.data : [],
    threats: threats.data.items.filter(({ time }) => time >= times.start),
  });
  return {
    ok: true as const,
    data: {
      agents,
      threats: threats.data.items,
      times,
      canManage: account.ok && account.data.is_admin,
    },
    receivedAt: now,
  };
});

/** Everything the Agents page shows for a date range. */
export async function getAgents(range: RangeKey): Promise<ApiResult<AgentList>> {
  const fleet = await loadFleet(range);
  if (!fleet.ok) return fleet;
  const { agents, threats, times, canManage } = fleet.data;
  return {
    ...fleet,
    data: { agents, canManage, report: toFleetReport(agents, threats, times) },
  };
}

const agentInfoSchema = z.object({
  deployerName: z.string(),
  revoked: z.boolean(),
  policy: z.string(),
  applicationsInteracted: listOf(
    z.object({
      applicationName: z.string(),
      credentials: listOf(z.object({ credentialID: z.string() })),
    }),
  ),
  credentials: z.object({
    list: listOf(
      z.object({
        credentialID: z.string(),
        authMethod: z.string(),
        intentCount: z.number(),
        lastUsedAt: z.string().nullable(),
        status: z.object({ value: z.enum(["active", "flagged", "compromised"]) }),
      }),
    ),
  }),
});

const scoresSchema = z.object({
  scores: listOf(
    z.object({
      callee_name: z.string(),
      intent_score: z.number(),
      policy_score: z.number(),
      hallucination_score: z.number(),
      trust: z.number(),
    }),
  ),
});

export type AgentCredential = {
  id: string;
  method: string;
  status: "active" | "flagged" | "compromised";
  /** Apps it was used for. */
  apps: string[];
  /** Since it was first used. */
  intents: number;
  lastUsedMinutesAgo: number | null;
};

export type AgentIntent = {
  id: string;
  prompt: string;
  apps: string[];
  startedBy: string;
  minutesAgo: number;
  /** Incidents in the whole intent, also those of other agents. */
  incidents: number;
};

export type AgentIncident = {
  id: string;
  intentId: string;
  title: string;
  severity: RiskKey;
  /** The app or agent it called when it was stopped. */
  target: string;
  startedBy: string | null;
  minutesAgo: number;
};

export type TrustScore = {
  id: string;
  target: string;
  trust: number;
  intent: number;
  policy: number;
  hallucination: number;
};

type IntentCounts = { all: number; withIncident: number };

export type AgentDetail = {
  agent: Agent;
  canManage: boolean;
  /** Place in the list's own order, for Previous and Next. */
  place: { position: number; total: number; previous: string | null; next: string | null };
  /** Its intents, and those where it caused an incident: in the range and in the period before. */
  intentCounts: IntentCounts;
  /** `null` for all time. */
  previousIntentCounts: IntentCounts | null;
  /** Newest first. */
  intents: AgentIntent[];
  incidents: AgentIncident[];
  /** Per day, per hour for 24h, or per week for all time, oldest first. */
  trend: { axis: string; label: string; intents: number; incidents: number }[];
  /** Most frequent first. */
  errors: { name: string; count: number }[];
  incidentsByTarget: { target: string; bySeverity: SeverityCounts }[];
  /** Most recently used first. */
  credentials: AgentCredential[];
  /** One per app or agent it called. Comes later than the rest; empty when the scoring service didn't answer. */
  trust: Promise<TrustScore[]>;
};

export function toAgentDetail({
  agents,
  id,
  info,
  intents,
  threats,
  times,
  now,
}: {
  agents: readonly Agent[];
  id: string;
  info: z.infer<typeof agentInfoSchema>;
  /** This agent's, of the range and the period before. */
  intents: readonly Intent[];
  /** Everyone's, of the range and the period before. */
  threats: readonly Threat[];
  times: PeriodTimes;
  now: number;
}): Omit<AgentDetail, "canManage" | "trust"> | null {
  const index = agents.findIndex((agent) => agent.id === id);
  const agent = agents[index];
  if (!agent) return null;

  const minutesSince = (time: number) => Math.max(0, (now - time) / MINUTE);
  const own = threats.filter(({ from }) => from.did === id);
  const current = own.filter(({ time }) => time >= times.start);
  const withIncident = new Set(own.map(({ intentId }) => intentId));
  const isCurrent = ({ startedAt }: Intent) => Date.parse(startedAt) >= times.start;
  const counts = (list: readonly Intent[]): IntentCounts => ({
    all: list.length,
    withIncident: list.filter(({ intentID }) => withIncident.has(intentID)).length,
  });
  const currentIntents = intents.filter(isCurrent);
  const intentsPerSlot = countPerSlot(
    times,
    currentIntents.map(({ startedAt }) => Date.parse(startedAt)),
  );
  const incidentsPerSlot = countPerSlot(
    times,
    current.map(({ time }) => time),
  );
  const starterOf = (intent: Intent) => intent.initiatorName || shortenId(intent.initiatorDID);

  return {
    agent: {
      ...agent,
      owner: info.deployerName || agent.owner,
      isRevoked: info.revoked,
      policy: info.policy,
    },
    place: {
      position: index + 1,
      total: agents.length,
      previous: agents[index - 1]?.id ?? null,
      next: agents[index + 1]?.id ?? null,
    },
    intentCounts: counts(currentIntents),
    previousIntentCounts:
      times.previousStart < times.start
        ? counts(intents.filter((intent) => !isCurrent(intent)))
        : null,
    intents: currentIntents.map((intent) => ({
      id: intent.intentID,
      prompt: intent.titleFull || "No prompt recorded",
      apps: intent.apps.map(({ did, name }) => name || shortenId(did)),
      startedBy: starterOf(intent),
      minutesAgo: minutesSince(Date.parse(intent.startedAt)),
      incidents: intent.threatCount,
    })),
    incidents: current.map((threat) => ({
      id: threat.id,
      intentId: threat.intentId,
      title: threat.title,
      severity: threat.severity,
      target: threat.to.name,
      startedBy: threat.intent ? starterOf(threat.intent) : null,
      minutesAgo: minutesSince(threat.time),
    })),
    trend: slotLabels(times).map((slot, i) => ({
      ...slot,
      intents: intentsPerSlot[i] ?? 0,
      incidents: incidentsPerSlot[i] ?? 0,
    })),
    errors: groupThreats(current, ({ title }) => title).map(([name, group]) => ({
      name,
      count: group.length,
    })),
    incidentsByTarget: groupThreats(current, ({ to }) => to.name).map(([target, group]) => ({
      target,
      bySeverity: severityCounts(group),
    })),
    credentials: info.credentials.list.map((credential) => ({
      id: credential.credentialID,
      method: credential.authMethod,
      status: credential.status.value,
      apps: info.applicationsInteracted
        .filter(({ credentials }) =>
          credentials.some(({ credentialID }) => credentialID === credential.credentialID),
        )
        .map(({ applicationName }) => applicationName),
      intents: credential.intentCount,
      lastUsedMinutesAgo: credential.lastUsedAt
        ? minutesSince(Date.parse(credential.lastUsedAt))
        : null,
    })),
  };
}

async function getTrustScores(agentDID: string): Promise<TrustScore[]> {
  const result = await apiGet("/agent-lhi-scores", { agentDID }, scoresSchema, {
    isOptional: true,
  });
  if (!result.ok) return [];
  return result.data.scores.map((score, index) => ({
    // Two things it called can have the same name.
    id: String(index),
    target: score.callee_name,
    trust: score.trust,
    intent: score.intent_score,
    policy: score.policy_score,
    hallucination: score.hallucination_score,
  }));
}

/** Everything the page of one agent shows for a date range. `not_found` when it isn't in the list. */
export async function getAgentDetail(
  id: string,
  range: AgentRangeKey,
): Promise<ApiResult<AgentDetail>> {
  const since = range === "all" ? 0 : timesOf({ range }, await getNow()).previousStart;
  // Not awaited: they come from the CBAC service, which can be slow or down.
  const trust = getTrustScores(id);
  const [fleet, info, intents] = await Promise.all([
    loadFleet(range),
    apiGet("/agent-info", { agentDID: id, credentialsPageSize: 100 }, agentInfoSchema),
    getAllPages("/agent-intents", "intentsList", intentSchema, {
      idOf: ({ intentID }) => intentID,
      query: { agentDID: id },
      isOld: ({ startedAt }) => Date.parse(startedAt) < since,
    }),
  ]);
  if (!fleet.ok) return fleet;
  const { agents, threats, canManage } = fleet.data;
  // The API answers "not authorized" for an agent that doesn't exist.
  if (!agents.some((agent) => agent.id === id)) return { ok: false, error: "not_found" };
  if (!info.ok) return info;
  if (!intents.ok) return intents;

  const detail = toAgentDetail({
    agents,
    id,
    info: info.data,
    intents: intents.data.items,
    threats,
    times:
      range === "all"
        ? allTimeOf(
            [
              ...intents.data.items.map(({ startedAt }) => Date.parse(startedAt)),
              ...threats.filter(({ from }) => from.did === id).map(({ time }) => time),
            ],
            fleet.receivedAt,
          )
        : fleet.data.times,
    now: fleet.receivedAt,
  });
  return detail
    ? { ...fleet, data: { ...detail, canManage, trust } }
    : { ok: false, error: "not_found" };
}
