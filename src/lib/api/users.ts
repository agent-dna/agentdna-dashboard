import "server-only";

import { cache } from "react";
import { z } from "zod";

import { type RiskKey, riskKeys } from "@/config/checks";
import { levelOfRisk } from "@/config/error-codes";
import { getAccount, ownId } from "@/lib/api/account";
import { type ActiveUser, getActiveUsers, getActivityPaths } from "@/lib/api/activity";
import { apiGet } from "@/lib/api/client";
import { getAgentIntentsSince, getIntentsSince, type Intent } from "@/lib/api/intents";
import { getNow } from "@/lib/api/now";
import { listOf } from "@/lib/api/pages";
import { getPeople, nameOfDid, type Person, personByDid } from "@/lib/api/people";
import { type AgentRecord, getAgentRecords } from "@/lib/api/registry";
import { getThreatsSince, groupThreats, severityCounts, type Threat } from "@/lib/api/threats";
import type { ApiResult } from "@/lib/api/types";
import { percentOf, realDid, shortenId } from "@/lib/format";
import {
  ALL_TIME,
  countPerSlot,
  isWithin,
  loadFrom,
  type Period,
  type PeriodTimes,
  slotLabels,
  timesOfAny,
} from "@/lib/ranges";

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
  /** Their own name, or whoever used an agent they deployed. */
  startedBy: string;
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
  bySeverity: SeverityCounts;
  /** Their incidents per hour or day of the range, oldest first. */
  trend: { axis: string; label: string; bySeverity: SeverityCounts }[];
  /** The ones they called, most calls first, then the ones they only deployed. */
  agents: UserAgent[];
  /** Apps of their intents in the range, most intents first. `agents`: the ones they reach it through. */
  apps: { id: string; name: string; intents: number; agents: number }[];
  /** Since the beginning, not per range. */
  credentials: UserCredential[];
  /**
   * They started it, or an agent they deployed took part. Newest first. Not awaited: it takes requests for
   * every agent they deployed.
   */
  intents: Promise<UserIntent[]>;
  /** Of the intents they started, newest first. */
  incidents: UserIncident[];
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
  times: PeriodTimes;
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
  const { people, intents, threats, active, everActive, times, now, viewer } = sources;
  const agentName = new Map(sources.agents.map((agent) => [agent.agentID, agent.agentName]));
  const personOf = personByDid(people);
  const isByUser = ({ intent }: Threat) =>
    intent !== undefined && personOf(intent.initiatorDID) !== undefined;
  const isInRange = (intent: Intent) => isWithin(times, Date.parse(intent.startedAt));
  const current = threats.filter((threat) => isWithin(times, threat.time));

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
    previousIncidents: threats.filter((threat) => threat.time < times.start && isByUser(threat))
      .length,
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

const getSources = cache(async (period: Period): Promise<ApiResult<UserSources>> => {
  const now = await getNow();
  const { previousStart } = loadFrom(period, now);
  const [account, people, agents, active, everActive, intents, threats] = await Promise.all([
    getAccount(),
    getPeople(),
    getAgentRecords(),
    getActiveUsers(period),
    getActiveUsers(ALL_TIME),
    getIntentsSince("all", previousStart),
    getThreatsSince(previousStart, previousStart),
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
      times: timesOfAny(period, now, [
        ...intents.data.items.map(({ startedAt }) => Date.parse(startedAt)),
        ...threats.data.items.map(({ time }) => time),
      ]),
      now,
      viewer: { email: ownId(account.data), isAdmin: account.data.is_admin },
    },
  };
});

/** Everything the Users page shows for a date range. */
export async function getUsers(period: Period): Promise<ApiResult<UserList>> {
  const sources = await getSources(period);
  return sources.ok ? { ...sources, data: toUserList(sources.data) } : sources;
}

const credentialStatus = z.enum(["active", "flagged", "compromised"]);
const userInfoSchema = z.object({
  user: z.object({
    /** All of them, also those they no longer use. */
    dids: listOf(z.string()).transform((dids) => dids.filter(realDid)),
    userID: z.string().transform(realDid),
    email: z.string(),
    displayName: z.string(),
    createdAt: z.string(),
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

async function getUserInfo(id: string): Promise<ApiResult<UserInfo>> {
  const query = { credentialsPageSize: MAX_CREDENTIALS };
  const [account, info] = await Promise.all([
    getAccount(),
    apiGet(
      "/user-info",
      { ...(id.includes("@") ? { email: id } : { userID: id }), ...query },
      userInfoSchema,
    ),
  ]);
  if (info.ok || info.error !== "not_found" || !account.ok) return info;
  // Admins are kept apart from the users, unless they are one too.
  const { is_admin, email, did } = account.data;
  if (!is_admin || !realDid(did) || (id !== email && id !== did)) return info;
  const admin = await apiGet(`/admins/${encodeURIComponent(did)}`, query, userInfoSchema);
  if (!admin.ok) return admin;
  const { user } = admin.data;
  return { ...admin, data: { ...admin.data, user: { ...user, email: ownId(account.data) } } };
}

/** The people with all DIDs of the one the info is about, who is added when the list doesn't have them. */
export function withPerson(people: readonly Person[], { user }: Pick<UserInfo, "user">): Person[] {
  const { email, userID, displayName, createdAt } = user;
  const known = people.find((person) => person.email === email);
  const dids = [...new Set([...(userID ? [userID] : []), ...(known?.dids ?? []), ...user.dids])];
  if (known) return people.map((person) => (person === known ? { ...known, dids } : person));
  return [
    ...people,
    {
      userID,
      email,
      userName: displayName,
      name: displayName || email,
      createdAt,
      dids,
      totalIntents: 0,
      totalThreats: 0,
      accessAgentCount: 0,
    },
  ];
}

/** Everything one user's page shows for a date range. Only an admin may open somebody else's. */
export async function getUser(id: string, period: Period): Promise<ApiResult<UserDetail>> {
  const [info, loaded, paths] = await Promise.all([
    getUserInfo(id),
    getSources(period),
    getActivityPaths(period),
  ]);
  if (!info.ok) return info;
  if (!loaded.ok) return loaded;
  if (!paths.ok) return paths;

  const sources = { ...loaded.data, people: withPerson(loaded.data.people, info.data) };
  const list = toUserList(sources);
  const ranked = list.users
    .filter((user) => user.isVisible)
    .toSorted((a, b) => b.incidents - a.incidents);
  const index = ranked.findIndex((user) => user.email === info.data.user.email);
  const user = ranked[index];
  if (!user) return { ok: false, error: "not_found" };

  const pathsOfUser = paths.data.filter((path) => user.dids.includes(path.user.did));
  const throughAgents = (app: string) =>
    new Set(pathsOfUser.filter((path) => path.app?.did === app).map((path) => path.agent.did)).size;

  return {
    ...loaded,
    data: {
      ...toUserActivity(user, sources),
      intents: getUserIntents(user, sources, loadFrom(period, sources.now).start),
      user,
      isAllowed: typeof info.data.user.status === "boolean" ? info.data.user.status : null,
      canManage: sources.viewer.isAdmin,
      position: {
        index,
        total: ranked.length,
        previous: ranked[index - 1]?.id ?? null,
        next: ranked[index + 1]?.id ?? null,
      },
      apps: appsOf(user, sources).map((app) => ({ ...app, agents: throughAgents(app.id) })),
      credentials: toCredentials(info.data, sources.now),
    },
  };
}

const deployedBy = (user: User, agents: readonly AgentRecord[]) =>
  agents.filter(({ deployer }) => user.dids.includes(deployer));

async function getUserIntents(user: User, sources: UserSources, since: number) {
  const results = await Promise.all(
    deployedBy(user, sources.agents).map(({ agentID }) => getAgentIntentsSince(agentID, since)),
  );
  // Without one of them the page still has the intents they started.
  const agentIntents = results.flatMap((result) => (result.ok ? result.data.items : []));
  return toUserIntents(user, sources, agentIntents);
}

const intentsInRange = (user: User, { intents, times }: UserSources) =>
  intents.filter(
    (intent) => startedBy(user, intent) && isWithin(times, Date.parse(intent.startedAt)),
  );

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

/** The intents they started in the range, and `agentIntents`: those that agents they deployed took part in. */
export function toUserIntents(
  user: User,
  sources: UserSources,
  agentIntents: readonly Intent[],
): UserIntent[] {
  const { times, now } = sources;
  const involved = new Map(
    [...intentsInRange(user, sources), ...agentIntents]
      .filter((intent) => isWithin(times, Date.parse(intent.startedAt)))
      .map((intent) => [intent.intentID, intent]),
  );
  return [...involved.values()]
    .map((intent) => ({
      id: intent.intentID,
      prompt: intent.titleFull || "No prompt recorded",
      startedBy: startedBy(user, intent)
        ? user.name
        : intent.initiatorName || shortenId(intent.initiatorDID),
      apps: intent.apps.map((app) => app.name || app.did),
      interactions: intent.interactionsCount,
      incidents: intent.threatCount,
      minutesAgo: minutesSince(intent.startedAt, now),
    }))
    .sort((a, b) => a.minutesAgo - b.minutesAgo);
}

/** What the user did in the range, and what went wrong. */
export function toUserActivity(user: User, sources: UserSources) {
  const { agents, threats, times, now, people } = sources;
  const current = threats.filter(
    (threat) => isWithin(times, threat.time) && startedBy(user, threat.intent),
  );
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
  const deployed = deployedBy(user, agents);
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
    bySeverity: severityCounts(current),
    trend: toTrend(current, times),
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
        };
      })
      .sort((a, b) => b.calls - a.calls || b.incidents - a.incidents),
    incidents,
  };
}

function toTrend(threats: readonly Threat[], times: PeriodTimes): UserDetail["trend"] {
  const perRisk = riskKeys.map((risk) => ({
    risk,
    counts: countPerSlot(
      times,
      threats.filter(({ severity }) => severity === risk).map(({ time }) => time),
    ),
  }));
  return slotLabels(times).map((slot, index) => {
    const bySeverity = { C: 0, H: 0, M: 0, L: 0 };
    for (const { risk, counts } of perRisk) bySeverity[risk] = counts[index] ?? 0;
    return { ...slot, bySeverity };
  });
}

export function toCredentials(
  info: Pick<UserInfo, "applicationsInteracted" | "credentials">,
  now: number,
): UserCredential[] {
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
