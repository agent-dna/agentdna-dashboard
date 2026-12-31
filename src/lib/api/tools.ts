import "server-only";

import { cache } from "react";
import { z } from "zod";

import type { CheckKey, RiskKey } from "@/config/checks";
import { levelOfRisk } from "@/config/error-codes";
import { getAccount } from "@/lib/api/account";
import { type ActivityGraph, getActivityGraph } from "@/lib/api/activity";
import { apiGet } from "@/lib/api/client";
import { getIntentsSince, type Intent } from "@/lib/api/intents";
import { getNow } from "@/lib/api/now";
import { listOf } from "@/lib/api/pages";
import { getToolRecords, type ToolRecord } from "@/lib/api/registry";
import { checkCounts, getThreatsSince, groupThreats, type Threat } from "@/lib/api/threats";
import type { ApiResult } from "@/lib/api/types";
import { percentOf } from "@/lib/format";
import {
  countPerSlot,
  isWithin,
  loadFrom,
  type Period,
  type PeriodTimes,
  slotLabels,
  timesOfAny,
} from "@/lib/ranges";

/** Incidents by the check that caught them. `other`: errors of the tool itself. */
export type CountByCheck = Record<CheckKey | "other", number>;

export type ToolError = {
  code: number;
  name: string;
  /** Critical, high or low: the color of the code's badge. */
  level: "c" | "h" | "l";
};

/** A tool and what happened with it in the range. The API's "app" is the same thing. */
export type Tool = {
  /** DID, also its id in the URL. */
  id: string;
  name: string;
  /** Agents that called it. */
  agents: { id: string; name: string; calls: number }[];
  /** Calls from agents. */
  calls: number;
  intents: number;
  /** Share of these intents with an incident at this tool, in percent. */
  incidentRate: number;
  incidents: number;
  byCheck: CountByCheck;
  previousByCheck: CountByCheck;
  /** The error it returned most often. */
  topError: (ToolError & { count: number }) | null;
};

export type TrendPoint = {
  value: number;
  /** Shown while pointing at it, e.g. "3 Dec, 12:00 UTC". */
  label: string;
  /** Shown under the chart, e.g. "3 Dec". */
  axis: string;
};

/** Incidents per hour or day, oldest first. */
export type ToolTrends = Record<"grade" | "cbac", TrendPoint[]>;

export type ToolList = {
  tools: Tool[];
  /** All tools together. An intent that used two of them counts once. */
  intents: number;
  incidentRate: number;
  byCheck: CountByCheck;
  previousByCheck: CountByCheck;
  trends: ToolTrends;
  /** `false`: the API only sends the intents this person may see. */
  isWholeOrganization: boolean;
};

export type ToolIntent = {
  id: string;
  prompt: string;
  startedBy: string;
  interactions: number;
  minutesAgo: number;
  /** What went wrong at this tool, newest first. */
  incidents: { check: CheckKey | null; severity: RiskKey; error: ToolError }[];
};

export type ToolDetail = {
  tool: Tool;
  trends: ToolTrends;
  /** Its place among all tools, most incidents first. */
  position: { index: number; total: number; previous: string | null; next: string | null };
  /** `null` when it was never called. */
  lastUsedMinutesAgo: number | null;
  /** Newest first. */
  intents: ToolIntent[];
  /** Of every agent that ever called it. Comes later than the rest; empty when the scoring service didn't answer. */
  scores: Promise<AgentScores[]>;
  isWholeOrganization: boolean;
};

export type ToolSources = {
  records: readonly ToolRecord[];
  graph: ActivityGraph;
  /** Started in the range, newest first. */
  intents: readonly Intent[];
  /** In the range and in the period before. */
  threats: readonly Threat[];
  times: PeriodTimes;
};

export const involvesTool = (threat: Threat, id: string) =>
  threat.from.did === id || threat.to.did === id;
export const usesTool = (intent: Intent, id: string) => intent.apps.some((app) => app.did === id);

const toError = ({ code, title, severity }: Threat): ToolError => ({
  code,
  name: title,
  level: levelOfRisk(severity),
});

function countByCheck(threats: readonly Threat[]): CountByCheck {
  const counts = checkCounts(threats);
  return { ...counts, other: threats.length - counts.grade - counts.cbac - counts.safe };
}

/**
 * How many intents there are, and the share with at least one of the incidents. A call that was stopped
 * can leave the tool out of its intent's `apps`, so the intents of the incidents are counted too.
 */
function countIntents(intents: readonly Intent[], threats: readonly Threat[]) {
  const withIncident = new Set(threats.map((threat) => threat.intentId));
  const all = new Set([...intents.map((intent) => intent.intentID), ...withIncident]);
  return { intents: all.size, incidentRate: percentOf(withIncident.size, all.size) };
}

function trendsOf(threats: readonly Threat[], times: PeriodTimes): ToolTrends {
  const labels = slotLabels(times);
  const line = (check: CheckKey) =>
    countPerSlot(
      times,
      threats.filter((threat) => threat.check === check).map((threat) => threat.time),
    ).map((value, index) => ({ value, label: "", axis: "", ...labels[index] }));
  return { grade: line("grade"), cbac: line("cbac") };
}

export function toToolList({
  records,
  graph,
  intents,
  threats,
  times,
}: ToolSources): Omit<ToolList, "isWholeOrganization"> {
  const ids = new Set(records.map((record) => record.toolDID));
  const all = threats.filter((threat) => ids.has(threat.from.did) || ids.has(threat.to.did));
  const now = all.filter((threat) => isWithin(times, threat.time));
  const before = all.filter((threat) => threat.time < times.start);
  const names = new Map(graph.agents.map((agent) => [agent.agentDID, agent.agentName]));
  const used = intents.filter((intent) => intent.apps.some((app) => ids.has(app.did)));

  return {
    tools: records.map(({ toolDID: id, toolName }): Tool => {
      const edges = graph.agentAppEdges.filter((edge) => edge.to === id);
      const own = now.filter((threat) => involvesTool(threat, id));
      const ownIntents = used.filter((intent) => usesTool(intent, id));
      const [top] = groupThreats(own, (threat) => threat.code);
      return {
        id,
        name: toolName || id,
        agents: edges.map((edge) => ({
          id: edge.from,
          name: names.get(edge.from) || edge.from,
          calls: edge.count,
        })),
        calls: edges.reduce((sum, edge) => sum + edge.count, 0),
        ...countIntents(ownIntents, own),
        incidents: own.length,
        byCheck: countByCheck(own),
        previousByCheck: countByCheck(before.filter((threat) => involvesTool(threat, id))),
        topError: top?.[1][0] ? { ...toError(top[1][0]), count: top[1].length } : null,
      };
    }),
    ...countIntents(used, now),
    byCheck: countByCheck(now),
    previousByCheck: countByCheck(before),
    trends: trendsOf(now, times),
  };
}

export function toToolIntents(
  id: string,
  intents: readonly Intent[],
  threats: readonly Threat[],
  now: number,
): ToolIntent[] {
  const incidents = new Map(
    groupThreats(
      threats.filter((threat) => involvesTool(threat, id)),
      (threat) => threat.intentId,
    ),
  );
  // Also those that only an incident ties to the tool, like in `countIntents`.
  const own = new Map(
    [
      ...intents.filter((intent) => usesTool(intent, id) || incidents.has(intent.intentID)),
      ...[...incidents.values()].flatMap(([threat]) => threat?.intent ?? []),
    ].map((intent) => [intent.intentID, intent]),
  );
  return [...own.values()]
    .toSorted((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
    .map((intent) => ({
      id: intent.intentID,
      prompt: intent.titleFull || "No prompt recorded",
      startedBy: intent.initiatorName || intent.initiatorDID,
      interactions: intent.interactionsCount,
      minutesAgo: (now - Date.parse(intent.startedAt)) / 60_000,
      incidents: (incidents.get(intent.intentID) ?? []).map((threat) => ({
        check: threat.check,
        severity: threat.severity,
        error: toError(threat),
      })),
    }));
}

const getSources = cache(async (period: Period): Promise<ApiResult<ToolSources>> => {
  const now = await getNow();
  const since = loadFrom(period, now);
  const [records, graph, intents, threats] = await Promise.all([
    getToolRecords(),
    getActivityGraph(period),
    getIntentsSince("all", since.start),
    getThreatsSince(since.previousStart, since.start),
  ]);
  if (!records.ok) return records;
  if (!graph.ok) return graph;
  if (!intents.ok) return intents;
  if (!threats.ok) return threats;
  const startOf = ({ startedAt }: Intent) => Date.parse(startedAt);
  const times = timesOfAny(period, now, [
    ...threats.data.items.map(({ time }) => time),
    ...intents.data.items.map(startOf),
  ]);
  return {
    ok: true,
    receivedAt: now,
    data: {
      records: records.data.items,
      graph: graph.data,
      intents: intents.data.items.filter((intent) => isWithin(times, startOf(intent))),
      threats: threats.data.items,
      times,
    },
  };
});

/** Everything the Tools page shows for a date range. */
export async function getTools(period: Period): Promise<ApiResult<ToolList>> {
  const [account, sources] = await Promise.all([getAccount(), getSources(period)]);
  if (!account.ok) return account;
  if (!sources.ok) return sources;
  return {
    ...sources,
    data: { ...toToolList(sources.data), isWholeOrganization: account.data.is_admin },
  };
}

const infoSchema = z.object({ lastInteractedAt: z.string().nullable() });
const scoresSchema = z.object({
  agents: listOf(
    z.object({
      agentDID: z.string(),
      agentName: z.string(),
      intentScore: z.number(),
      policyScore: z.number(),
      hallucinationScore: z.number(),
      trust: z.number(),
    }),
  ),
});

export type AgentScores = z.infer<typeof scoresSchema>["agents"][number];

async function getAgentScores(toolDID: string): Promise<AgentScores[]> {
  const result = await apiGet("/tool-agent-scores", { toolDID }, scoresSchema, {
    isOptional: true,
  });
  return result.ok ? result.data.agents : [];
}

/** Everything one tool's page shows for a date range. `not_found` when there is no tool with that DID. */
export async function getTool(id: string, period: Period): Promise<ApiResult<ToolDetail>> {
  // Not awaited: they come from the CBAC service, which can be slow or down.
  const scores = getAgentScores(id);
  const [list, sources, info] = await Promise.all([
    getTools(period),
    getSources(period),
    apiGet("/tool-info", { toolDID: id }, infoSchema),
  ]);
  if (!list.ok) return list;
  if (!sources.ok) return sources;
  if (!info.ok) return info;

  const ranked = list.data.tools.toSorted((a, b) => b.incidents - a.incidents);
  const index = ranked.findIndex((tool) => tool.id === id);
  const tool = ranked[index];
  if (!tool) return { ok: false, error: "not_found" };

  const { intents, threats, times } = sources.data;
  const own = threats.filter((threat) => involvesTool(threat, id) && isWithin(times, threat.time));
  const { lastInteractedAt } = info.data;

  return {
    ...sources,
    data: {
      tool,
      trends: trendsOf(own, times),
      position: {
        index,
        total: ranked.length,
        previous: ranked[index - 1]?.id ?? null,
        next: ranked[index + 1]?.id ?? null,
      },
      lastUsedMinutesAgo: lastInteractedAt
        ? (sources.receivedAt - Date.parse(lastInteractedAt)) / 60_000
        : null,
      intents: toToolIntents(id, intents, own, sources.receivedAt),
      scores,
      isWholeOrganization: list.data.isWholeOrganization,
    },
  };
}
