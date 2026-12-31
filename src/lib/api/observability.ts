import "server-only";

import { z } from "zod";

import {
  type ActiveUser,
  type ActivityEdge,
  type ActivityGraph,
  type ActivityPath,
  getActiveUsers,
  getActivityGraph,
  getActivityPaths,
  getObserved,
} from "@/lib/api/activity";
import { getNow } from "@/lib/api/now";
import { listOf } from "@/lib/api/pages";
import { getPeople, type Person, personByDid } from "@/lib/api/people";
import { type AgentRecord, getAgentRecords } from "@/lib/api/registry";
import { getThreatsSince } from "@/lib/api/threats";
import type { ApiResult } from "@/lib/api/types";
import { shortenId } from "@/lib/format";
import { isLimited, type Period, timesOf } from "@/lib/ranges";

/** Calls that were stopped (`flagged`), or let through with doubts (`elevated`). */
type Risks = { elevated: number; flagged: number };

export type GraphNode = Risks & {
  /** A DID. A person who has several is one node, with their email address as ID. */
  id: string;
  kind: "user" | "agent" | "app";
  name: string;
  /** To agents for a person, to apps for an agent, and received for an app. */
  calls: number;
  /** What the person's own page is found by. The same as `id` for agents and apps. */
  pageId: string;
  /** Agents only. `null` when the agents list doesn't have it. */
  about: { deployedBy: string; createdAt: string; hasPolicy: boolean; score: number } | null;
};

export type GraphLink = Risks & { id: string; from: string; to: string; count: number };

/** Someone started intents with this agent, and they reached this app. `null`: they reached none. */
export type GraphPath = { userId: string; agentId: string; appId: string | null };

export type Observability = {
  /** `incidents`: `null` when they couldn't be counted. */
  totals: { calls: number; users: number; agents: number; apps: number; incidents: number | null };
  /** Per kind, the most active first. */
  nodes: GraphNode[];
  links: GraphLink[];
  paths: GraphPath[];
};

/** Who used which agents, and which apps those called. The rest is loaded when a path is picked. */
export async function getObservability(range: Period): Promise<ApiResult<Observability>> {
  const times = isLimited(range) ? timesOf(range, await getNow()) : null;
  const [graph, users, paths, agents, people, threats] = await Promise.all([
    getActivityGraph(range),
    getActiveUsers(range),
    getActivityPaths(range),
    getAgentRecords(),
    getPeople(),
    getThreatsSince(times?.start ?? 0),
  ]);
  if (!graph.ok) return graph;
  if (!users.ok) return users;
  if (!paths.ok) return paths;
  return {
    ...graph,
    data: toObservability({
      graph: graph.data,
      users: users.data,
      paths: paths.data,
      // Only details come from these three: the plane works without them.
      agents: agents.ok ? agents.data.items : [],
      people: people.ok ? people.data : [],
      incidents:
        threats.ok && threats.data.isComplete
          ? threats.data.items.filter(({ time }) => !times || time < times.end).length
          : null,
    }),
  };
}

export function toObservability({
  graph,
  users,
  paths,
  agents,
  people,
  incidents,
}: {
  graph: ActivityGraph;
  users: readonly ActiveUser[];
  paths: readonly ActivityPath[];
  agents: readonly AgentRecord[];
  people: readonly Person[];
  incidents: number | null;
}): Observability {
  const personOf = personByDid(people);
  const userIds = new Map(users.map(({ userDID, email }) => [userDID, email || userDID]));
  const userId = (did: string) => userIds.get(did) ?? did;

  const links = new Map<string, GraphLink>();
  const addLink = (from: string, { to, count, elevated, flagged }: ActivityEdge) => {
    const id = `${from}>${to}`;
    const link = links.get(id) ?? { id, from, to, count: 0, elevated: 0, flagged: 0 };
    links.set(id, {
      ...link,
      count: link.count + count,
      elevated: link.elevated + elevated,
      flagged: link.flagged + flagged,
    });
  };
  for (const user of users) for (const edge of user.agentEdges) addLink(userId(user.userDID), edge);
  for (const edge of graph.agentAppEdges) addLink(edge.from, edge);

  const totalsOf = (own: (link: GraphLink) => boolean) => {
    const sum = { calls: 0, elevated: 0, flagged: 0 };
    for (const link of links.values()) {
      if (!own(link)) continue;
      sum.calls += link.count;
      sum.elevated += link.elevated;
      sum.flagged += link.flagged;
    }
    return sum;
  };
  const records = new Map(agents.map((agent) => [agent.agentID, agent]));

  const userNodes = new Map<string, GraphNode>();
  for (const { userDID, userName, email } of users) {
    const id = userId(userDID);
    const person = personOf(userDID);
    // Another DID of someone who is listed already: only better if it is the one people are listed by.
    if (userNodes.has(id) && !person) continue;
    userNodes.set(id, {
      id,
      kind: "user",
      name: userName || email || shortenId(userDID),
      pageId: person?.userID || person?.email || userDID,
      about: null,
      ...totalsOf((link) => link.from === id),
    });
  }
  const agentNodes = graph.agents.map(({ agentDID: id, agentName }): GraphNode => {
    const record = records.get(id);
    return {
      id,
      kind: "agent",
      name: agentName || shortenId(id),
      pageId: id,
      about: record
        ? {
            deployedBy: personOf(record.deployer)?.name ?? "",
            createdAt: record.createdAt,
            hasPolicy: record.policy !== "",
            score: record.score,
          }
        : null,
      ...totalsOf((link) => link.from === id),
    };
  });
  const appNodes = graph.apps.map(({ appDID: id, appName }): GraphNode => ({
    id,
    kind: "app",
    name: appName || shortenId(id),
    pageId: id,
    about: null,
    ...totalsOf((link) => link.to === id),
  }));
  const byActivity = (nodes: Iterable<GraphNode>) =>
    [...nodes].sort((a, b) => b.calls - a.calls || a.name.localeCompare(b.name));

  return {
    totals: {
      calls: graph.agentAppEdges.reduce((sum, { count }) => sum + count, 0),
      users: userNodes.size,
      agents: agentNodes.length,
      apps: appNodes.length,
      incidents,
    },
    nodes: [...byActivity(userNodes.values()), ...byActivity(agentNodes), ...byActivity(appNodes)],
    links: [...links.values()],
    paths: paths.map(({ user, agent, app }) => ({
      userId: userId(user.did),
      agentId: agent.did,
      appId: app?.did ?? null,
    })),
  };
}

// ---- Loaded when a path is picked ----

/** Users by email address, which covers all their DIDs, or else by DID. */
const userQuery = (id: string) => (id.includes("@") ? { email: id } : { userDID: id });

const peersSchema = listOf(
  z.object({
    agentDID: z.string(),
    agentName: z.string(),
    /** Calls between the two agents. */
    count: z.number(),
    elevated: z.number(),
    flagged: z.number(),
    /** Intents both took part in. */
    intentsCount: z.number(),
  }),
);
const agentFlowSchema = z.object({
  peers: peersSchema,
  apps: listOf(
    z.object({
      appDID: z.string(),
      calledBy: listOf(z.object({ agentDID: z.string(), count: z.number() })),
    }),
  ),
});
const appFlowSchema = z.object({
  peers: peersSchema,
  users: listOf(z.object({ userDID: z.string(), email: z.string() })),
});

export type Peer = Risks & { id: string; name: string; calls: number; intents: number };

/** The agents that worked with the picked one. */
export type AgentFlow = {
  peers: Peer[];
  /** The apps these intents reached, with each agent's calls. `null`: not known without a user. */
  apps: { id: string; callers: { id: string; calls: number }[] }[] | null;
  /** The people who started intents with the picked peer. `null`: no peer was picked, or a user was. */
  users: string[] | null;
};

export type FlowQuery = {
  range: Period;
  agentId: string;
  peerId?: string;
} & ({ userId: string; appId?: string } | { userId?: undefined; appId: string });

export async function getAgentFlow(query: FlowQuery): Promise<ApiResult<AgentFlow>> {
  const { range, agentId: agentDID, peerId: peerDID } = query;
  const peersOf = (peers: z.infer<typeof peersSchema>) =>
    peers
      .map(({ agentDID: id, agentName, count, intentsCount, elevated, flagged }) => ({
        id,
        name: agentName || shortenId(id),
        calls: count,
        intents: intentsCount,
        elevated,
        flagged,
      }))
      .sort((a, b) => b.intents - a.intents || a.name.localeCompare(b.name));

  if (query.userId === undefined) {
    const result = await getObserved(
      "/observability-app-flow",
      range,
      { appDID: query.appId, agentDID, peerDID },
      appFlowSchema,
    );
    if (!result.ok) return result;
    const { peers, users } = result.data;
    return {
      ...result,
      data: {
        peers: peersOf(peers),
        apps: null,
        users: peerDID ? users.map(({ email, userDID }) => email || userDID) : null,
      },
    };
  }

  const result = await getObserved(
    "/observability-agent-flow",
    range,
    { ...userQuery(query.userId), agentDID, peerDID },
    agentFlowSchema,
  );
  if (!result.ok) return result;
  return {
    ...result,
    data: {
      peers: peersOf(result.data.peers),
      apps: result.data.apps.map(({ appDID, calledBy }) => ({
        id: appDID,
        callers: calledBy.map((caller) => ({ id: caller.agentDID, calls: caller.count })),
      })),
      users: null,
    },
  };
}

const runsSchema = z.object({
  total: z.number(),
  intentsList: listOf(
    z
      .object({
        intentID: z.string(),
        intentTitle: z.string(),
        outcome: z.enum(["allowed", "elevated", "flagged"]),
        policy: z.string().nullable(),
        flags: z.number(),
        interactionsCount: z.number(),
        agents: listOf(z.object({ did: z.string(), name: z.string() })),
        appCalls: listOf(z.object({ agentDID: z.string(), appDID: z.string() })),
        startedAt: z.string(),
        reviewStatus: z.string(),
      })
      .transform(({ intentID, intentTitle, interactionsCount, agents, appCalls, ...rest }) => ({
        ...rest,
        id: intentID,
        prompt: intentTitle || "No prompt recorded",
        interactions: interactionsCount,
        agentIds: agents.map(({ did }) => did),
        calls: appCalls.map(({ agentDID, appDID }) => ({ agentId: agentDID, appId: appDID })),
      })),
  ),
});

/** One intent on the picked path. */
export type GraphRun = z.infer<typeof runsSchema>["intentsList"][number];

export type RunsQuery = {
  range: Period;
  userId: string;
  agentId: string;
  peerId?: string;
  appId?: string;
};

/** The latest intents on the picked path. `total` counts all of them. */
export async function getRuns(
  query: RunsQuery,
): Promise<ApiResult<{ total: number; runs: GraphRun[] }>> {
  const result = await getObserved(
    "/observability-intents",
    query.range,
    {
      ...userQuery(query.userId),
      agentDID: query.agentId,
      peerDID: query.peerId,
      appDID: query.appId,
    },
    runsSchema,
  );
  if (!result.ok) return result;
  return { ...result, data: { total: result.data.total, runs: result.data.intentsList } };
}
