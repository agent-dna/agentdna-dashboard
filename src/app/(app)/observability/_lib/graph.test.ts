import { describe, expect, it } from "vitest";

import type { AgentFlow, GraphNode, GraphRun, Observability } from "@/lib/api/observability";

import {
  createGraph,
  drawnLinks,
  emptySelection,
  highlightOf,
  infoSubjects,
  type Loaded,
  nodesIn,
  nothingLoaded,
  pickNode,
  type Selection,
  sourcesOfRun,
  traceOf,
} from "./graph";

const node = (id: string, kind: GraphNode["kind"]): GraphNode => ({
  id,
  kind,
  name: id,
  calls: 1,
  pageId: id,
  elevated: 0,
  flagged: 0,
  about: null,
});
const link = (from: string, to: string, count: number, flagged = 0) => ({
  id: `${from}>${to}`,
  from,
  to,
  count,
  elevated: 0,
  flagged,
});

// Ann → lead, whose helper calls the store. Ben → solo → mail.
const data: Observability = {
  totals: { calls: 8, users: 2, agents: 3, apps: 2, incidents: 0 },
  nodes: [
    node("ann", "user"),
    node("ben", "user"),
    node("lead", "agent"),
    node("helper", "agent"),
    node("solo", "agent"),
    node("store", "app"),
    node("mail", "app"),
  ],
  links: [
    link("ann", "lead", 7),
    link("helper", "store", 3),
    link("ben", "solo", 3),
    link("solo", "mail", 5, 1),
  ],
  paths: [
    { userId: "ann", agentId: "lead", appId: "store" },
    { userId: "ben", agentId: "solo", appId: "mail" },
  ],
};
const flow: AgentFlow = {
  peers: [{ id: "helper", name: "helper", calls: 4, intents: 7, elevated: 0, flagged: 0 }],
  apps: [{ id: "store", callers: [{ id: "helper", calls: 2 }] }],
  users: null,
};
const loaded: Loaded = { flow, runs: null };
const graph = createGraph(data);
const empty = emptySelection("user");
const ann = pickNode(graph, empty, "user", "ann");
const annLead = pickNode(graph, ann, "agent", "lead");
const litLinks = (...args: Parameters<typeof highlightOf>) => [
  ...(highlightOf(...args).links ?? []),
];
const names = (...args: Parameters<typeof traceOf>) => traceOf(...args).map(({ name }) => name);

describe("graph", () => {
  it("lights up the path of the picked node, and lets go of it on a second click", () => {
    expect(ann).toMatchObject({ picks: { user: "ann" }, tab: "user" });
    const { isLit } = highlightOf(graph, ann);
    expect(isLit("agent", "lead")).toBe(true);
    expect(isLit("app", "store")).toBe(true);
    expect(isLit("app", "mail")).toBe(false);
    expect(pickNode(graph, ann, "user", "ann")).toEqual(empty);
  });

  it("starts again when a pick doesn't fit the others", () => {
    expect(pickNode(graph, ann, "app", "mail").picks).toEqual({ app: "mail" });
  });

  it("keeps an agent picked that no user asked, and lights its own links", () => {
    const helper = pickNode(graph, empty, "agent", "helper");
    expect(helper.picks).toEqual({ agent: "helper" });
    expect(litLinks(graph, helper)).toEqual(["agent|helper>store"]);
  });

  it("adds the peers and their lines once they are loaded", () => {
    expect(nodesIn(graph, "peer", null)).toEqual([]);
    expect(nodesIn(graph, "peer", flow).map(({ id }) => id)).toEqual(["helper"]);
    expect(litLinks(graph, annLead, loaded)).toEqual([
      "agent|ann>lead",
      "agent|lead>helper",
      "peer|helper>store",
    ]);
    const keys = (loadedFlow: AgentFlow | null) =>
      drawnLinks(graph, annLead, loadedFlow).map(({ key }) => key);
    expect(keys(flow)).toEqual(expect.arrayContaining(["agent|lead>helper", "peer|helper>store"]));
    expect(keys(null)).not.toContain("agent|lead>helper");
  });

  it("only gives counts that are about the picked path", () => {
    const countOf = (...args: Parameters<typeof drawnLinks>) =>
      drawnLinks(...args).find(({ key }) => key.endsWith("|helper>store"))?.count;
    expect(countOf(graph, empty, null)).toBe(3);
    expect(countOf(graph, ann, null)).toBeNull();
    expect(countOf(graph, annLead, flow)).toBe(2);
    expect(countOf(graph, { ...empty, risk: "flagged" }, null)).toBe(0);
  });

  it("drops the picked peer along with its agent", () => {
    const withPeer = pickNode(graph, annLead, "peer", "helper");
    expect(infoSubjects(graph, withPeer, nothingLoaded).agent?.id).toBe("helper");
    expect(pickNode(graph, withPeer, "agent", "lead").picks).toEqual({ user: "ann" });
  });

  it("lights only risky links for a risk filter", () => {
    expect(litLinks(graph, { ...empty, risk: "flagged" })).toEqual(["agent|solo>mail"]);
  });

  it("draws every line from left to right, also from the app", () => {
    const mail = drawnLinks(graph, emptySelection("app"), null).find(
      ({ key }) => key === "agent|solo>mail",
    );
    expect(mail).toMatchObject({ left: { role: "app" }, right: { role: "agent" } });
  });

  it("draws a line to a peer that was never called: they still share intents", () => {
    const silent = { ...flow, peers: [{ ...flow.peers[0]!, calls: 0 }] };
    expect(drawnLinks(graph, annLead, silent).map(({ key }) => key)).toContain("agent|lead>helper");
  });

  it("goes through the picked peer to the users, when it starts from an app", () => {
    const viaPeer = {
      ...emptySelection("app"),
      picks: { app: "store", agent: "lead", peer: "helper" },
    };
    const withUsers = { flow: { ...flow, apps: null, users: ["ann", "ben"] }, runs: null };
    expect(drawnLinks(graph, viaPeer, withUsers.flow)).toContainEqual({
      key: "peer|ann>helper",
      count: null,
      left: { role: "peer", id: "helper" },
      right: { role: "user", id: "ann" },
    });
    expect(litLinks(graph, viaPeer, withUsers)).toContain("peer|ann>helper");
    // Ben's intents began with another agent. He can be picked, and stays on the path.
    expect(litLinks(graph, viaPeer, withUsers)).toContain("peer|ben>helper");
    const ben = pickNode(graph, viaPeer, "user", "ben", withUsers.flow);
    expect(ben.picks).toEqual({ ...viaPeer.picks, user: "ben" });
    expect(highlightOf(graph, ben, { flow, runs: null }).isLit("user", "ben")).toBe(true);
    expect(pickNode(graph, viaPeer, "user", "ben").picks).toEqual({ user: "ben" });
    expect(litLinks(graph, viaPeer, withUsers)).not.toContain("agent|ann>lead");
  });

  it("brings the line to an intent from every app it reached, or else from the last agent", () => {
    const run = (...apps: string[]) =>
      ({ calls: apps.map((appId) => ({ agentId: "lead", appId })) }) as GraphRun;
    const sources = (selection: Pick<Selection, "start" | "picks">, ...apps: string[]) =>
      sourcesOfRun(graph, selection, run(...apps)).map(({ role, id }) => `${role}|${id}`);
    expect(sources(annLead, "store", "mail", "store")).toEqual(["app|store", "app|mail"]);
    expect(sources(annLead)).toEqual(["agent|lead"]);
    expect(sources({ start: "user", picks: { ...annLead.picks, peer: "helper" } })).toEqual([
      "peer|helper",
    ]);
    expect(sources({ start: "app", picks: annLead.picks }, "store")).toEqual(["user|ann"]);
  });

  it("traces the path, with the peers when there are any", () => {
    expect(names(graph, pickNode(graph, empty, "user", "ben"))).toEqual(["ben", "solo", "mail"]);
    expect(names(graph, annLead, loaded)).toEqual(["ann", "lead", "helper", "store"]);
  });
});
