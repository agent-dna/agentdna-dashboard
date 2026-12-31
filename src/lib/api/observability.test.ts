// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "s" }) }) }));

const fetchMock = vi.fn<typeof fetch>();
const answer = (data: unknown) =>
  fetchMock.mockResolvedValue(Response.json({ status: true, data, message: "" }));
const sentQuery = () => {
  const url = new URL(String(fetchMock.mock.calls[0]![0]));
  return { path: url.pathname, ...Object.fromEntries(url.searchParams) };
};
const load = () => import("./observability");

beforeEach(() => {
  vi.resetModules();
  fetchMock.mockReset();
  vi.stubEnv("AGENTDNA_API_URL", "https://api.test/v1");
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const edge = (from: string, to: string, count: number, flagged = 0) => ({
  from,
  to,
  count,
  flagged,
  elevated: 0,
  lastAt: "2026-12-20T10:00:00Z",
});
const user = (userDID: string, agentEdges: ReturnType<typeof edge>[]) => ({
  userDID,
  userName: "Ann",
  email: "ann@test.example",
  lastActiveAt: "2026-12-20T10:00:00Z",
  agentEdges,
});

describe("toObservability", () => {
  it("makes one node of a person's DIDs and adds up their calls", async () => {
    const { toObservability } = await load();
    const data = toObservability({
      graph: {
        agents: [{ agentDID: "a1", agentName: "Lead", revoked: false }],
        apps: [{ appDID: "t1", appName: "Store" }],
        agentAppEdges: [edge("a1", "t1", 5, 2)],
      },
      users: [user("u1", [edge("u1", "a1", 3)]), user("u2", [edge("u2", "a1", 4)])],
      paths: [
        {
          user: { did: "u2", name: "Ann" },
          agent: { did: "a1", name: "Lead" },
          app: { did: "t1", name: "Store" },
          interactionsCount: 8,
        },
      ],
      agents: [],
      people: [],
      incidents: null,
    });
    expect(data.totals).toEqual({ calls: 5, users: 1, agents: 1, apps: 1, incidents: null });
    expect(data.nodes).toMatchObject([
      { id: "ann@test.example", kind: "user", calls: 7, pageId: "u1" },
      { id: "a1", kind: "agent", calls: 5, flagged: 2, about: null },
      { id: "t1", kind: "app", calls: 5, flagged: 2 },
    ]);
    expect(data.links).toMatchObject([
      { from: "ann@test.example", to: "a1", count: 7 },
      { from: "a1", to: "t1", count: 5, flagged: 2 },
    ]);
    expect(data.paths).toEqual([{ userId: "ann@test.example", agentId: "a1", appId: "t1" }]);
  });
});

const peer = {
  agentDID: "a2",
  agentName: "Helper",
  count: 2,
  elevated: 0,
  flagged: 0,
  intentsCount: 3,
};

describe("getAgentFlow", () => {
  it("asks for a user by email address", async () => {
    answer({ peers: [peer], apps: [{ appDID: "t1", calledBy: [{ agentDID: "a2", count: 6 }] }] });
    const { getAgentFlow } = await load();
    const result = await getAgentFlow({
      range: { range: "7d" },
      agentId: "a1",
      userId: "ann@test.example",
    });
    expect(sentQuery()).toEqual({
      path: "/v1/observability-agent-flow",
      email: "ann@test.example",
      agentDID: "a1",
      range: "7d",
    });
    expect(result).toMatchObject({
      ok: true,
      data: {
        peers: [{ id: "a2", calls: 2, intents: 3 }],
        apps: [{ id: "t1", callers: [{ id: "a2", calls: 6 }] }],
        users: null,
      },
    });
  });

  it("asks from the app when no user is picked", async () => {
    answer({ peers: null, users: [{ userDID: "u1", email: "" }] });
    const { getAgentFlow } = await load();
    const result = await getAgentFlow({
      range: { range: "7d" },
      agentId: "a1",
      appId: "t1",
      peerId: "a2",
    });
    expect(sentQuery()).toMatchObject({ path: "/v1/observability-app-flow", appDID: "t1" });
    expect(result).toMatchObject({ ok: true, data: { peers: [], apps: null, users: ["u1"] } });
  });
});

it("getRuns returns the intents of a path", async () => {
  answer({
    total: 60,
    intentsList: [
      {
        intentID: "Qm1",
        intentTitle: "",
        outcome: "flagged",
        policy: null,
        flags: 1,
        interactionsCount: 4,
        agents: [{ did: "a1", name: "Lead" }],
        appCalls: [{ agentDID: "a1", appDID: "t1", count: 1 }],
        startedAt: "2026-12-20T10:00:00Z",
        reviewStatus: "Unacknowledged",
      },
    ],
  });
  const { getRuns } = await load();
  expect(await getRuns({ range: { range: "24h" }, userId: "did-1", agentId: "a1" })).toMatchObject({
    ok: true,
    data: {
      total: 60,
      runs: [
        {
          id: "Qm1",
          prompt: "No prompt recorded",
          agentIds: ["a1"],
          calls: [{ agentId: "a1", appId: "t1" }],
        },
      ],
    },
  });
  expect(sentQuery()).toMatchObject({ userDID: "did-1", agentDID: "a1", range: "24h" });
});
