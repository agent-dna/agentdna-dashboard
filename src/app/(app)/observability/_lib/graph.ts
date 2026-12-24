import type {
  AgentFlow,
  GraphLink,
  GraphNode,
  GraphPath,
  GraphRun,
  Observability,
} from "@/lib/api/observability";
import { formatCount, formatNumber } from "@/lib/format";

export type StartFrom = "user" | "app";
/** What a column shows. Peers are the agents that took part in the picked agent's intents. */
export type Role = "user" | "agent" | "peer" | "app";
export type InfoTab = "user" | "agent" | "app" | "intent";
export type Risk = "all" | "risk" | "flagged";

export const rolesFrom: Record<StartFrom, readonly [Role, Role, Role, Role]> = {
  user: ["user", "agent", "peer", "app"],
  app: ["app", "agent", "peer", "user"],
};

export type Graph = Observability & { node: (id: string) => GraphNode | undefined };

export type Picks = Partial<Record<Role, string>>;
export type Selection = {
  start: StartFrom;
  /** Picked node per role. */
  picks: Picks;
  runId: string | null;
  search: string;
  risk: Risk;
  tab: InfoTab | null;
};

/** What is loaded for the current picks. `null` until then. */
export type Loaded = { flow: AgentFlow | null; runs: readonly GraphRun[] | null };
export const nothingLoaded: Loaded = { flow: null, runs: null };

export const emptySelection = (start: StartFrom): Selection => ({
  start,
  picks: {},
  runId: null,
  search: "",
  risk: "all",
  tab: null,
});

export function createGraph(data: Observability): Graph {
  const byId = new Map(data.nodes.map((node) => [node.id, node]));
  return { ...data, node: (id) => byId.get(id) };
}

const unique = <T>(values: readonly T[]) => [...new Set(values)];
const isKnown = <T>(value: T | null | undefined): value is T => value != null;

export const hasPicks = ({ picks }: Pick<Selection, "picks">) => Object.keys(picks).length > 0;

/** Calls of a link or node that the risk filter is about. */
export const risksIn = (
  { elevated, flagged }: Pick<GraphLink, "elevated" | "flagged">,
  risk: Risk,
) => (risk === "flagged" ? flagged : elevated + flagged);

/** The nodes a column lists, in order. The peers are only known once they are loaded. */
export function nodesIn(graph: Graph, role: Role, flow: AgentFlow | null) {
  if (role === "peer")
    return (flow?.peers ?? []).map((peer) => graph.node(peer.id)).filter(isKnown);
  return graph.nodes.filter((node) => node.kind === role);
}

/** Paths through the picked user, agent and app. */
export function pathsThrough(graph: Graph, { user, agent, app }: Picks): GraphPath[] {
  return graph.paths.filter(
    (path) =>
      (!user || path.userId === user) &&
      (!agent || path.agentId === agent) &&
      (!app || path.appId === app),
  );
}

/** Picks a node, or lets go of it when it was picked. */
export function pickNode(
  graph: Graph,
  selection: Selection,
  role: Role,
  id: string,
  flow: AgentFlow | null = null,
): Selection {
  const { start } = selection;
  let picks = { ...selection.picks };
  if (picks[role] === id) delete picks[role];
  else picks[role] = id;

  // The peers belong to the picked agent and to where the path starts.
  if (role === "agent" || role === start) delete picks.peer;
  // It doesn't fit the other picks: start again from it.
  const fits =
    role === "peer" ||
    (role === "user" && usersOfPeer(selection, flow)?.includes(id)) ||
    pathsThrough(graph, picks).length > 0;
  if (picks[role] && !fits) picks = { [role]: id };
  const kind = graph.node(id)?.kind ?? null;
  return { ...emptySelection(start), picks, tab: Object.keys(picks).length ? kind : null };
}

/** Nodes the search finds, or `null` when it is empty. */
export function searchNodes(graph: Graph, search: string) {
  const query = search.trim().toLowerCase();
  return query ? graph.nodes.filter((node) => node.name.toLowerCase().includes(query)) : null;
}

/** The column in which the agent of a link stands. An agent can be in both. */
type AgentRole = "agent" | "peer";
const linkKey = (role: AgentRole, from: string, to: string) => `${role}|${from}>${to}`;

export type Highlight = {
  /** Lit links by `DrawnLink.key`. `null`: nothing is highlighted, so nothing is dimmed. */
  links: ReadonlySet<string> | null;
  isLit: (role: Role, id: string) => boolean;
  /** Nodes with a ring. */
  matches: ReadonlySet<string>;
};

/** Whoever the picked peer worked for, when the plane starts from an app: they stand right of the peers. */
function usersOfPeer({ start, picks }: Pick<Selection, "start" | "picks">, flow: AgentFlow | null) {
  if (start !== "app" || !picks.peer) return null;
  return picks.user ? [picks.user] : (flow?.users ?? null);
}

/** What stands out on the map for the current selection. */
export function highlightOf(
  graph: Graph,
  selection: Selection,
  { flow, runs }: Loaded = nothingLoaded,
): Highlight {
  const { picks, risk } = selection;
  const found = searchNodes(graph, selection.search);
  const matches = new Set(found?.map((node) => node.id));
  /** Lights links with both their ends, and `extra` nodes. */
  const ofLinks = (links: readonly GraphLink[], extra: Iterable<string> = []): Highlight => {
    const lit = new Set([...extra, ...links.flatMap((link) => [link.from, link.to])]);
    return {
      links: new Set(links.map((link) => linkKey("agent", link.from, link.to))),
      isLit: (_role, id) => lit.has(id),
      matches,
    };
  };

  if (risk !== "all") return ofLinks(graph.links.filter((link) => risksIn(link, risk) > 0));

  const run = runs?.find(({ id }) => id === selection.runId);
  if (run) {
    const { user, agent, peer, app } = picks;
    const lit = new Set([
      user,
      agent,
      peer,
      app,
      ...run.agentIds,
      ...run.calls.map(({ appId }) => appId),
    ]);
    const calls = run.calls.map(({ agentId, appId }) =>
      linkKey(agentId === agent ? "agent" : "peer", agentId, appId),
    );
    return {
      links: new Set([
        ...calls,
        ...(user && agent
          ? [
              selection.start === "app" && peer
                ? linkKey("peer", user, peer)
                : linkKey("agent", user, agent),
            ]
          : []),
        ...run.agentIds.map((id) => linkKey("agent", agent ?? "", id)),
      ]),
      isLit: (role, id) => (role === "agent" ? id === agent : lit.has(id)),
      matches,
    };
  }

  if (found)
    return ofLinks(
      graph.links.filter((link) => matches.has(link.from) || matches.has(link.to)),
      matches,
    );
  if (!hasPicks(selection)) return { links: null, isLit: () => true, matches };

  // Their intents can have begun with another agent, so the paths don't have all of them.
  const throughPeer = usersOfPeer(selection, flow);
  const paths = pathsThrough(graph, throughPeer ? { ...picks, user: undefined } : picks);
  // An agent that only worked for other agents starts no path: show what it is directly linked to.
  if (!paths.length) {
    const picked = new Set(Object.values(picks));
    return ofLinks(
      graph.links.filter((link) => picked.has(link.from) || picked.has(link.to)),
      picked,
    );
  }

  const appsWithPeer = picks.peer && flow?.apps?.map(({ id }) => id);
  const users = new Set(throughPeer ?? paths.map((path) => path.userId));
  const agents = new Set(paths.map((path) => path.agentId));
  const apps = new Set(
    paths
      .map((path) => path.appId)
      .filter(isKnown)
      .filter((id) => !appsWithPeer || appsWithPeer.includes(id)),
  );
  const peers = new Set(picks.peer ? [picks.peer] : flow?.peers.map(({ id }) => id));
  const callersOf = (appId: string) =>
    flow?.apps?.find(({ id }) => id === appId)?.callers.map(({ id }) => id);
  const lit = { user: users, agent: agents, peer: peers, app: apps };

  const links = new Set<string>();
  if (picks.peer) for (const id of throughPeer ?? []) links.add(linkKey("peer", id, picks.peer));
  for (const { userId, agentId, appId } of paths) {
    if (users.has(userId) && !throughPeer) links.add(linkKey("agent", userId, agentId));
    if (appId && apps.has(appId) && (callersOf(appId)?.includes(agentId) ?? true))
      links.add(linkKey("agent", agentId, appId));
  }
  for (const peer of peers) {
    if (picks.agent) links.add(linkKey("agent", picks.agent, peer));
    // Without the callers it is only known which agents called the app at all.
    for (const app of apps)
      if (callersOf(app)?.includes(peer) ?? picks.app === app)
        links.add(linkKey("peer", peer, app));
  }
  return { links, isLit: (role, id) => lit[role].has(id), matches };
}

/** A line between two columns, from left to right. */
export type DrawnLink = {
  key: string;
  /** Calls. `null`: only known for more than the picked path. */
  count: number | null;
  left: { role: Role; id: string };
  right: { role: Role; id: string };
};

/** The lines of the map. Those to peers appear with the peers. */
export function drawnLinks(
  graph: Graph,
  selection: Pick<Selection, "start" | "picks" | "risk" | "runId">,
  flow: AgentFlow | null,
) {
  const { start, picks, risk, runId } = selection;
  const roles = rolesFrom[start];
  const line = (
    agentRole: AgentRole,
    { from, to }: Pick<GraphLink, "from" | "to">,
    count: number | null,
    ends: readonly [{ role: Role; id: string }, { role: Role; id: string }],
  ): DrawnLink => {
    const [a, b] = ends;
    const [left, right] = roles.indexOf(a.role) < roles.indexOf(b.role) ? [a, b] : [b, a];
    return { key: linkKey(agentRole, from, to), count: runId === null ? count : null, left, right };
  };
  /** Calls to an app: those for the picked user, once they are loaded. */
  const appCalls = (link: GraphLink) => {
    if (!picks.user) return link.count;
    const callers = flow?.apps?.find(({ id }) => id === link.to)?.callers;
    return callers?.find(({ id }) => id === link.from)?.calls ?? null;
  };
  const countOf = (link: GraphLink, isToApp: boolean) => {
    if (risk !== "all") return risksIn(link, risk);
    if (isToApp) return appCalls(link);
    return picks.app ? null : link.count;
  };
  const peers = new Set(flow?.peers.map(({ id }) => id));

  const lines = graph.links.flatMap((link): DrawnLink[] => {
    const isToApp = graph.node(link.to)?.kind === "app";
    const count = countOf(link, isToApp);
    if (!isToApp)
      return [
        line("agent", link, count, [
          { role: "user", id: link.from },
          { role: "agent", id: link.to },
        ]),
      ];
    const app = { role: "app", id: link.to } as const;
    return [
      line("agent", link, count, [{ role: "agent", id: link.from }, app]),
      ...(peers.has(link.from)
        ? [line("peer", link, count, [{ role: "peer", id: link.from }, app])]
        : []),
    ];
  });
  const { agent } = picks;
  // Also to peers it never called: they only share intents.
  if (agent)
    for (const peer of flow?.peers ?? [])
      lines.push(
        line("agent", { from: agent, to: peer.id }, peer.calls, [
          { role: "agent", id: agent },
          { role: "peer", id: peer.id },
        ]),
      );
  const { peer } = picks;
  if (peer)
    for (const user of usersOfPeer(selection, flow) ?? [])
      lines.push(
        line("peer", { from: user, to: peer }, null, [
          { role: "peer", id: peer },
          { role: "user", id: user },
        ]),
      );
  return lines;
}

/**
 * Where the line to an intent comes from. From a user: every app it reached, or the last picked agent
 * when it reached none. From an app: the user, who stands right before the intents.
 */
export function sourcesOfRun(
  graph: Graph,
  { start, picks }: Pick<Selection, "start" | "picks">,
  run: GraphRun,
): { role: Role; id: string }[] {
  if (start === "app") return picks.user ? [{ role: "user", id: picks.user }] : [];
  const apps = unique([picks.app, ...run.calls.map(({ appId }) => appId)])
    .filter(isKnown)
    .filter((id) => graph.node(id)?.kind === "app");
  if (apps.length > 0) return apps.map((id) => ({ role: "app", id }));
  if (picks.peer) return [{ role: "peer", id: picks.peer }];
  return picks.agent ? [{ role: "agent", id: picks.agent }] : [];
}

/** The small text under a node's name. */
export function subtitleOf(node: GraphNode, role: Role, flow: AgentFlow | null) {
  if (role === "peer") {
    const intents = flow?.peers.find(({ id }) => id === node.id)?.intents ?? 0;
    return `${formatNumber(intents)} shared ${intents === 1 ? "intent" : "intents"}`;
  }
  return node.kind === "agent" && !node.calls ? "no app calls" : formatCount(node.calls, "call");
}

/** The picked way through the columns, one entry per column: a node, or how many there are. */
export function traceOf(graph: Graph, selection: Selection, loaded: Loaded = nothingLoaded) {
  const { isLit } = highlightOf(graph, { ...selection, runId: null }, loaded);
  return rolesFrom[selection.start].flatMap((role) => {
    const ids = unique(
      nodesIn(graph, role, loaded.flow)
        .filter((node) => isLit(role, node.id))
        .map((node) => node.id),
    );
    const [first] = ids;
    if (first === undefined) return [];
    return ids.length === 1
      ? [{ role, name: graph.node(first)?.name ?? first, isOne: true }]
      : [
          {
            role,
            name: formatCount(ids.length, role === "peer" ? "peer agent" : role),
            isOne: false,
          },
        ];
  });
}

/** The node or intent each info tab is about. */
export function infoSubjects(graph: Graph, { picks, runId }: Selection, { runs }: Loaded) {
  const node = (id: string | undefined) => (id === undefined ? undefined : graph.node(id));
  return {
    user: node(picks.user),
    agent: node(picks.peer ?? picks.agent),
    app: node(picks.app),
    intent: runs?.find(({ id }) => id === runId),
  };
}
