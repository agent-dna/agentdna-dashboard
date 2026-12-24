import "server-only";

import { cache } from "react";
import { z } from "zod";

import { type RiskKey, riskRank } from "@/config/checks";
import { levelOfRisk } from "@/config/error-codes";
import { getAccount } from "@/lib/api/account";
import { type ActiveUser, getActiveUsers, getActivityPaths } from "@/lib/api/activity";
import { apiGet } from "@/lib/api/client";
import { getIntentsSince, type Intent } from "@/lib/api/intents";
import { getNow } from "@/lib/api/now";
import { listOf } from "@/lib/api/pages";
import { getPeople, nameOfDid, type Person, personByDid } from "@/lib/api/people";
import { type AgentRecord, getAgentRecords } from "@/lib/api/registry";
import { getThreatsSince, groupThreats, severityCounts, type Threat } from "@/lib/api/threats";
import type { ApiResult } from "@/lib/api/types";
import { percentOf } from "@/lib/format";
import { timesOf } from "@/lib/ranges";
import type { RangeKey } from "@/lib/routes";

type SeverityCounts = Record<RiskKey, number>;

export type User = {
  /** Their DID, or their email address when they have none. Also the id in the URL. */
  id: string;
  /** Every DID they use. */
  dids: string[];
  name: string;
  email: string;
  /** The person who is signed in to the dashboard. */
  isYou: boolean;
  /** `false`: the API keeps this person's activity from the signed-in one, so the numbers mean nothing. */
  isVisible: boolean;
  /** Agents they called in the range. */
  agents: { id: string; name: string; calls: number }[];
  intents: number;
  /** Share of their intents with an incident, in percent. */
  incidentRate: number;
  incidents: number;
  criticalIncidents: number;
  /** `null` when they never called an agent. */
  lastActiveMinutesAgo: number | null;
  joinedAt: string;
};

export type UserList = {
  users: User[];
  /** The users' incidents in the period before. */
  previousIncidents: number;
  /** Incidents of intents that no user started, e.g. a scheduled job. */
  otherIncidents: number;
  /** Over all users. */
  incidentRate: number;
  /** `false`: the signed-in person only sees their own activity. */
  isWholeOrganization: boolean;
};

export type ErrorCode = {
  code: number;
  name: string;
  /** Critical, high or low: the color of the code's badge. */
  level: "c" | "h" | "l";
};

export type UserIntent = {
  id: string;
  prompt: string;
  apps: string[];
  interactions: number;
  incidents: number;
  minutesAgo: number;
};

export type UserIncident = {
  id: string;
  intentId: string;
  prompt: string;
  agent: { id: string; name: string };
  app: string | null;
  error: ErrorCode;
  severity: RiskKey;
  minutesAgo: number;
};

export type UserAgent = {
  id: string;
  name: string;
  deployedBy: string | null;
  isDeployedByUser: boolean;
  /** The user's own calls to it in the range. */
  calls: number;
  /** In this user's intents. */
  incidents: number;
  bySeverity: SeverityCounts;
};

export type UserCredential = {
  id: string;
  method: string;
  /** The applications it was used for. */
  apps: string[];
  status: "active" | "flagged" | "compromised";
  intents: number;
  lastUsedMinutesAgo: number | null;
};

export type UserDetail = {
  user: User;
  /** Whether they may use agents. `null` when the admin server didn't answer. */
  isAllowed: boolean | null;
  /** The signed-in person may change things here. */
  canManage: boolean;
  deployedAgents: number;
  /** Its place among the users that can be opened, most incidents first. */
  position: { index: number; total: number; previous: string | null; next: string | null };
  interactions: number;
  bySeverity: SeverityCounts;
  /** Share of intents with an incident: this user before, and all users now. */
  previousIncidentRate: number;
  /** `null` when the signed-in person only sees their own. */
  averageIncidentRate: number | null;
  errors: (ErrorCode & { count: number })[];
  /** The ones they called, most calls first, then the ones they only deployed. */
  agents: UserAgent[];
  /** Apps of their intents in the range, most intents first. `agents`: the ones they reach it through. */
  apps: { id: string; name: string; intents: number; agents: number }[];
  /** Since the beginning, not per range. */
  credentials: UserCredential[];
  /** Newest first, like `incidents`. */
  intents: UserIntent[];
  incidents: UserIncident[];
  /** Up to three incidents: the most severe, then the latest. */
  mostSerious: UserIncident[];
};

const minutesSince = (iso: string, now: number) => (now - Date.parse(iso)) / 60_000;

export type UserSources = {
  people: readonly Person[];
  agents: readonly AgentRecord[];
  /** People who called agents in the range, and ever. */
  active: readonly ActiveUser[];
  everActive: readonly ActiveUser[];
  /** In the range and in the period before. */
  intents: readonly Intent[];
  threats: readonly Threat[];
  start: number;
  now: number;
  viewer: { email: string; isAdmin: boolean };
};

const startedBy = (person: { dids: readonly string[] }, intent: Intent | undefined) =>
  intent !== undefined && person.dids.includes(intent.initiatorDID);

function rateOf(intents: readonly Intent[], threats: readonly Threat[]) {
  const ids = new Set(threats.map((threat) => threat.intentId));
  return percentOf(intents.filter((intent) => ids.has(intent.intentID)).length, intents.length);
}

export function toUserList(sources: UserSources): UserList {
  const { people, intents, threats, active, everActive, start, now, viewer } = sources;
  const agentName = new Map(sources.agents.map((agent) => [agent.agentID, agent.agentName]));
  const personOf = personByDid(people);
  const isByUser = ({ intent }: Threat) =>
    intent !== undefined && personOf(intent.initiatorDID) !== undefined;
  const isInRange = (intent: Intent) => Date.parse(intent.startedAt) >= start;
  const current = threats.filter((threat) => threat.time >= start);

  return {
    users: people.map((person): User => {
      const own = intents.filter((intent) => isInRange(intent) && startedBy(person, intent));
      const incidents = current.filter((threat) => startedBy(person, threat.intent));
      const isYou = person.email === viewer.email;
      const calls = new Map<string, number>();
      for (const user of active)
        if (person.dids.includes(user.userDID))
          for (const { to, count } of user.agentEdges) calls.set(to, (calls.get(to) ?? 0) + count);
      const lastActive = Math.max(
        ...everActive
          .filter((user) => person.dids.includes(user.userDID))
          .map((user) => Date.parse(user.lastActiveAt)),
      );
      return {
        id: person.userID || person.email,
        dids: person.dids,
        name: person.name,
        email: person.email,
        isYou,
        isVisible: isYou || viewer.isAdmin,
        agents: [...calls].map(([id, count]) => ({
          id,
          name: agentName.get(id) || id,
          calls: count,
        })),
        intents: own.length,
        incidentRate: rateOf(own, incidents),
        incidents: incidents.length,
        criticalIncidents: severityCounts(incidents).C,
        lastActiveMinutesAgo: Number.isFinite(lastActive) ? (now - lastActive) / 60_000 : null,
        joinedAt: person.createdAt,
      };
    }),
    previousIncidents: threats.filter((threat) => threat.time < start && isByUser(threat)).length,
    otherIncidents: current.filter(
      ({ intent }) => intent !== undefined && !personOf(intent.initiatorDID),
    ).length,
    incidentRate: rateOf(
      intents.filter((intent) => isInRange(intent) && personOf(intent.initiatorDID)),
      current,
    ),
    isWholeOrganization: viewer.isAdmin,
  };
}

const getSources = cache(async (range: RangeKey): Promise<ApiResult<UserSources>> => {
  const now = await getNow();
  const { start, previousStart } = timesOf({ range }, now);
  const [account, people, agents, active, everActive, intents, threats] = await Promise.all([
    getAccount(),
    getPeople(),
    getAgentRecords(),
    getActiveUsers(range),
    getActiveUsers("all"),
    getIntentsSince("all", previousStart),
    getThreatsSince(previousStart),
  ]);
  if (!account.ok) return account;
  if (!people.ok) return people;
  if (!agents.ok) return agents;
  if (!active.ok) return active;
  if (!everActive.ok) return everActive;
  if (!intents.ok) return intents;
  if (!threats.ok) return threats;
  return {
    ok: true,
    receivedAt: now,
    data: {
      people: people.data,
      agents: agents.data.items,
      active: active.data,
      everActive: everActive.data,
      intents: intents.data.items,
      threats: threats.data.items,
      start,
      now,
      viewer: { email: account.data.email, isAdmin: account.data.is_admin },
    },
  };
});

/** Everything the Users page shows for a date range. */
export async function getUsers(range: RangeKey): Promise<ApiResult<UserList>> {
  const sources = await getSources(range);
  return sources.ok ? { ...sources, data: toUserList(sources.data) } : sources;
}

const credentialStatus = z.enum(["active", "flagged", "compromised"]);
const userInfoSchema = z.object({
  user: z.object({
    dids: listOf(z.string()),
    status: z.union([z.boolean(), z.string()]).nullish(),
  }),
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
        status: z.object({ value: credentialStatus }),
      }),
    ),
  }),
});
export type UserInfo = z.infer<typeof userInfoSchema>;

/** The most the API sends at once. */
const MAX_CREDENTIALS = 100;

/** Everything one user's page shows for a date range. Only an admin may open somebody else's. */
export async function getUser(id: string, range: RangeKey): Promise<ApiResult<UserDetail>> {
  const [info, sources, paths] = await Promise.all([
    apiGet(
      "/user-info",
      {
        ...(id.includes("@") ? { email: id } : { userID: id }),
        credentialsPageSize: MAX_CREDENTIALS,
      },
      userInfoSchema,
    ),
    getSources(range),
    getActivityPaths(range),
  ]);
  if (!info.ok) return info;
  if (!sources.ok) return sources;
  if (!paths.ok) return paths;

  const list = toUserList(sources.data);
  const ranked = list.users
    .filter((user) => user.isVisible)
    .toSorted((a, b) => b.incidents - a.incidents);
  const index = ranked.findIndex((user) => user.id === id || user.dids.includes(id));
  const user = ranked[index];
  if (!user) return { ok: false, error: "not_found" };

  const pathsOfUser = paths.data.filter((path) => user.dids.includes(path.user.did));
  const throughAgents = (app: string) =>
    new Set(pathsOfUser.filter((path) => path.app?.did === app).map((path) => path.agent.did)).size;

  return {
    ...sources,
    data: {
      ...toUserActivity(user, sources.data),
      user,
      isAllowed: typeof info.data.user.status === "boolean" ? info.data.user.status : null,
      canManage: sources.data.viewer.isAdmin,
      position: {
        index,
        total: ranked.length,
        previous: ranked[index - 1]?.id ?? null,
        next: ranked[index + 1]?.id ?? null,
      },
      averageIncidentRate: list.isWholeOrganization ? list.incidentRate : null,
      apps: appsOf(user, sources.data).map((app) => ({ ...app, agents: throughAgents(app.id) })),
      credentials: toCredentials(info.data, sources.data.now),
    },
  };
}

const intentsInRange = (user: User, { intents, start }: UserSources) =>
  intents.filter((intent) => startedBy(user, intent) && Date.parse(intent.startedAt) >= start);

function appsOf(user: User, sources: UserSources) {
  const apps = new Map<string, { id: string; name: string; intents: number }>();
  for (const intent of intentsInRange(user, sources))
    for (const { did, name } of intent.apps) {
      const app = apps.get(did);
      if (app) app.intents += 1;
      else apps.set(did, { id: did, name: name || did, intents: 1 });
    }
  return [...apps.values()].sort((a, b) => b.intents - a.intents);
}

/** What the user did in the range, and what went wrong. */
export function toUserActivity(user: User, sources: UserSources) {
  const { agents, intents, threats, start, now, people } = sources;
  const own = intentsInRange(user, sources);
  const before = intents.filter(
    (intent) => startedBy(user, intent) && Date.parse(intent.startedAt) < start,
  );
  const all = threats.filter((threat) => startedBy(user, threat.intent));
  const current = all.filter((threat) => threat.time >= start);
  const record = new Map(agents.map((agent) => [agent.agentID, agent]));
  const personOf = personByDid(people);
  const errorOf = ({ code, title, severity }: Threat): ErrorCode => ({
    code,
    name: title,
    level: levelOfRisk(severity),
  });
  /** The caller, or the receiver when the call came from a person or a tool. */
  const agentOf = ({ from, to }: Threat) =>
    !record.has(from.did) && record.has(to.did) ? to : from;

  const incidents = current.map((threat): UserIncident => {
    const app = threat.intent?.apps.find(
      ({ did }) => did === threat.to.did || did === threat.from.did,
    );
    return {
      id: threat.id,
      intentId: threat.intentId,
      prompt: threat.intent?.titleFull || "No prompt recorded",
      agent: { id: agentOf(threat).did, name: agentOf(threat).name },
      app: app ? app.name || app.did : null,
      error: errorOf(threat),
      severity: threat.severity,
      minutesAgo: (now - threat.time) / 60_000,
    };
  });

  const byAgent = new Map(groupThreats(current, (threat) => agentOf(threat).did));
  const calls = new Map(user.agents.map((agent) => [agent.id, agent.calls]));
  const deployed = agents.filter((agent) => user.dids.includes(agent.deployer));
  const agentIds = new Set([
    ...calls.keys(),
    ...byAgent.keys(),
    ...deployed.map((agent) => agent.agentID),
  ]);
  const nameOf = (id: string) => {
    const threat = byAgent.get(id)?.[0];
    return record.get(id)?.agentName || (threat && agentOf(threat).name) || id;
  };

  return {
    deployedAgents: deployed.length,
    interactions: own.reduce((sum, intent) => sum + intent.interactionsCount, 0),
    bySeverity: severityCounts(current),
    previousIncidentRate: rateOf(
      before,
      all.filter((threat) => threat.time < start),
    ),
    errors: groupThreats(current, (threat) => threat.code).flatMap(([, group]) =>
      group[0] ? [{ ...errorOf(group[0]), count: group.length }] : [],
    ),
    agents: [...agentIds]
      .map((id): UserAgent => {
        const deployer = record.get(id)?.deployer;
        const group = byAgent.get(id) ?? [];
        return {
          id,
          name: nameOf(id),
          deployedBy: deployer ? nameOfDid(personOf(deployer), deployer) : null,
          isDeployedByUser: deployer !== undefined && user.dids.includes(deployer),
          calls: calls.get(id) ?? 0,
          incidents: group.length,
          bySeverity: severityCounts(group),
        };
      })
      .sort((a, b) => b.calls - a.calls || b.incidents - a.incidents),
    intents: own.map((intent): UserIntent => ({
      id: intent.intentID,
      prompt: intent.titleFull || "No prompt recorded",
      apps: intent.apps.map((app) => app.name || app.did),
      interactions: intent.interactionsCount,
      incidents: intent.threatCount,
      minutesAgo: minutesSince(intent.startedAt, now),
    })),
    incidents,
    mostSerious: incidents
      .toSorted(
        (a, b) => riskRank(a.severity) - riskRank(b.severity) || a.minutesAgo - b.minutesAgo,
      )
      .slice(0, 3),
  };
}

export function toCredentials(info: UserInfo, now: number): UserCredential[] {
  return info.credentials.list.map((credential) => ({
    id: credential.credentialID,
    method: credential.authMethod,
    apps: info.applicationsInteracted
      .filter((app) =>
        app.credentials.some((used) => used.credentialID === credential.credentialID),
      )
      .map((app) => app.applicationName),
    status: credential.status.value,
    intents: credential.intentCount,
    lastUsedMinutesAgo: credential.lastUsedAt ? minutesSince(credential.lastUsedAt, now) : null,
  }));
}
