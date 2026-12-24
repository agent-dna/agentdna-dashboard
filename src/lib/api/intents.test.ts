// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => {} }));

const session = { value: undefined as string | undefined };
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (session.value ? { value: session.value } : undefined) }),
}));

const intent = {
  agentsCount: 1,
  appDIDs: null,
  apps: null,
  initiatorDID: "did-person",
  initiatorName: "Test Person",
  intentID: "Qm1",
  interactionsCount: 3,
  startedAt: "2026-12-15T11:20:00Z",
  lastInteractionAt: "2026-12-15T11:26:04Z",
  status: "completed",
  threatCount: 1,
  threatDetected: true,
  titleFull: "Pay a test payee",
  warnings: [{ code: 5107, title: "Stale key", severity: "High", count: 1 }],
};

const body = {
  status: true,
  data: {
    counts: { all: 12, incidents: 3, safe: 10, threats: 2 },
    filter: "all",
    intentsList: [intent],
    page: 2,
    pageSize: 10,
    total: 12,
    totalPages: 2,
  },
  message: "",
};

const fetchMock = vi.fn<typeof fetch>();

async function load() {
  vi.resetModules();
  vi.stubEnv("AGENTDNA_API_URL", "https://api.test/v1");
  return import("./intents");
}

function sentRequest() {
  const [url, init] = fetchMock.mock.calls[0]!;
  return { url: String(url), cookie: new Headers(init?.headers).get("Cookie") };
}

beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue(Response.json(body));
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("getIntentList", () => {
  it("requests the page and returns typed data, with null lists as empty", async () => {
    const { getIntentList } = await load();
    const result = await getIntentList({ page: 2, filter: "all" });

    expect(sentRequest().url).toBe("https://api.test/v1/intent-list?page=2");
    expect(result).toMatchObject({
      ok: true,
      data: { total: 12, intentsList: [{ intentID: "Qm1", apps: [] }] },
    });
  });

  it("adds the filter when one is chosen", async () => {
    const { getIntentList } = await load();
    await getIntentList({ page: 1, filter: "threats" });
    expect(sentRequest().url).toBe("https://api.test/v1/intent-list?page=1&filter=threats");
  });

  it("sends the visitor's own session, and nothing when signed out", async () => {
    const { getIntentList } = await load();

    session.value = "token-1";
    await getIntentList({ page: 1, filter: "all" });
    expect(sentRequest().cookie).toBe("agentdna_session=token-1");

    session.value = undefined;
    fetchMock.mockClear().mockResolvedValue(Response.json(body));
    await getIntentList({ page: 1, filter: "all" });
    expect(sentRequest().cookie).toBeNull();
  });

  it("reports a missing session separately from other failures", async () => {
    const { getIntentList } = await load();
    const request = () => getIntentList({ page: 1, filter: "all" });

    fetchMock.mockResolvedValueOnce(Response.json({ status: false }, { status: 401 }));
    expect(await request()).toEqual({ ok: false, error: "unauthorized" });

    fetchMock.mockResolvedValueOnce(Response.json({ status: false }, { status: 403 }));
    expect(await request()).toEqual({ ok: false, error: "forbidden" });

    fetchMock.mockResolvedValueOnce(new Response("Bad gateway", { status: 502 }));
    expect(await request()).toEqual({ ok: false, error: "unavailable" });

    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect(await request()).toEqual({ ok: false, error: "unavailable" });

    fetchMock.mockResolvedValueOnce(Response.json({ status: true, data: { page: "1" } }));
    expect(await request()).toEqual({ ok: false, error: "unavailable" });
  });
});
