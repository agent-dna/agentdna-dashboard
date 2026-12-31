// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "s" }) }) }));

const NOW = Date.UTC(2026, 11, 20, 12);
const hoursAgo = (hours: number) => new Date(NOW - hours * 3_600_000).toISOString();

const intent = (intentID: string, hours: number, threatDetected: boolean) => ({
  intentID,
  titleFull: `Prompt ${intentID}`,
  status: "completed",
  threatCount: threatDetected ? 1 : 0,
  threatDetected,
  warnings: [],
  apps: [{ did: "app-mail", name: "Gmail" }],
  agentsCount: 1,
  interactionsCount: 3,
  initiatorDID: "did-maya",
  initiatorName: "Maya",
  startedAt: hoursAgo(hours),
  lastInteractionAt: null,
});
const threat = (intentID: string, hours: number, threatCode: number, from = "agent-a") => ({
  interactionID: `${intentID}-1.1`,
  intentID,
  threatID: `t-${intentID}`,
  from,
  fromName: from,
  to: "app-mail",
  toName: "Gmail",
  time: hoursAgo(hours),
  message: "",
  threatCode,
  threatTitle: `Title ${threatCode}`,
});

const intents = [
  intent("i1", 1, true),
  intent("i2", 2, false),
  intent("i3", 30, true),
  intent("i4", 60, false),
];
const threats = [
  threat("i1", 1, 1001),
  threat("i1b", 3, 4001),
  threat("i3", 30, 3205),
  threat("old", 60, 3205),
];

const resource = (name: string) => ({
  resourceID: `https://${name}.test/`,
  name,
  trustStatus: "Unreviewed",
  intentCount: 1,
  credentialCount: 0,
});
const appCounts = { total: 9, active: 4, withIncident: 2 };
let homeMetrics: unknown;

/** Pages of two, so loading has to follow them. */
function paged(key: string, items: unknown[], url: URL) {
  const page = Number(url.searchParams.get("page"));
  return {
    [key]: items.slice((page - 1) * 2, page * 2),
    total: items.length,
    totalPages: Math.ceil(items.length / 2),
    page,
    pageSize: 2,
  };
}

const fetchMock = vi.fn<typeof fetch>(async (input) => {
  const url = new URL(String(input));
  const answers: Record<string, () => unknown> = {
    "/threats-list": () => paged("threatsList", threats, url),
    "/intent-list": () => ({
      ...paged(
        "intentsList",
        url.searchParams.get("filter") ? intents.filter((i) => i.threatDetected) : intents,
        url,
      ),
      // The API's own counts, also of what isn't in the list.
      counts: { all: 4000, threats: 300, safe: 3700 },
    }),
    "/top-threats": () => [
      { threat_code: "1001", severity: "Critical" },
      { threat_code: "3205", severity: "High" },
    ],
    "/agents-list": () => ({
      ...paged("agentsList", [], url),
      total: 7,
    }),
    "/home-metrics": () => homeMetrics,
    "/resources-list": () => paged("resourcesList", ["a", "b", "c"].map(resource), url),
    "/observability-graph": () => ({
      agents: [{ agentDID: "agent-a", agentName: "A", revoked: false }],
      apps: null,
      agentAppEdges: null,
    }),
  };
  return Response.json({ status: true, data: answers[url.pathname]?.(), message: "" });
});

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  vi.stubEnv("AGENTDNA_API_URL", "https://api.test");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockClear();
  homeMetrics = { agentCount: 7, report: { apps: appCounts } };
});

describe("reports counted from the API's lists", () => {
  it("counts the incidents of the range and of the one before", async () => {
    const { getIncidentReport } = await import("./incidents");
    const result = await getIncidentReport({ range: "24h" });
    if (!result.ok) throw new Error(result.error);
    expect(result.data).toMatchObject({
      total: 2,
      previousTotal: 1,
      intents: 2,
      intentsWithIncident: 1,
      bySeverity: { C: 1, H: 0, M: 0, L: 1 },
      agentsWithIncidents: 1,
      agentsThatRan: 1,
    });
    // 4001 isn't from a check, and its intent isn't known.
    expect(result.data.codes).toEqual([
      { code: 1001, name: "Title 1001", level: "c", check: "safe", count: 1 },
      { code: 4001, name: "Title 4001", level: "l", check: null, count: 1 },
    ]);
    expect(result.data.latest[0]).toMatchObject({
      intentId: "i1",
      prompt: "Prompt i1",
      agents: ["agent-a"],
      apps: ["Gmail"],
      startedBy: "Maya",
      minutesAgo: 60,
    });
  });

  it("stops loading pages at the start of the period before", async () => {
    const { getThreatsSince } = await import("./threats");
    await getThreatsSince(NOW - 2 * 3_600_000);
    const pages = fetchMock.mock.calls.filter(([url]) => String(url).includes("threats-list"));
    expect(pages).toHaveLength(1);
  });

  it("takes the intents of incidents from the list of all intents when the page loads that", async () => {
    const { getIncidentReport } = await import("./incidents");
    const result = await getIncidentReport({ range: "all" });
    if (!result.ok) throw new Error(result.error);
    expect(result.data).toMatchObject({ total: 4, intents: 4, intentsWithIncident: 2 });
    expect(result.data.latest[0]).toMatchObject({ prompt: "Prompt i1", startedBy: "Maya" });
    const lists = fetchMock.mock.calls
      .map(([url]) => String(url))
      .filter((url) => url.includes("/intent-list"));
    expect(lists).not.toHaveLength(0);
    expect(lists.some((url) => url.includes("filter="))).toBe(false);
  });

  it("asks for the intents of incidents when the page loads fewer intents than that", async () => {
    const { getThreatsSince } = await import("./threats");
    const result = await getThreatsSince(NOW - 48 * 3_600_000, NOW - 24 * 3_600_000);
    if (!result.ok) throw new Error(result.error);
    expect(result.data.items.find(({ intentId }) => intentId === "i3")?.intent).toBeDefined();
    const urls = fetchMock.mock.calls.map(([url]) => String(url));
    expect(urls.some((url) => url.includes("filter=threats"))).toBe(true);
  });

  it("puts the incidents of Home in the right hour", async () => {
    const { getHomeReport } = await import("./home");
    const result = await getHomeReport({ range: "24h" });
    if (!result.ok) throw new Error(result.error);
    const { signals, intents: counts, agents } = result.data;
    expect(counts).toEqual({ successful: 1, withIncident: 1 });
    expect(agents).toMatchObject({ active: 1, total: 7 });
    const safe = signals.find(({ check }) => check === "safe");
    expect(safe?.points.indexOf(1)).toBe(23);
    expect(signals.find(({ check }) => check === "cbac")).toMatchObject({ value: 0, previous: 1 });
  });

  it("counts destinations, not tools, as the apps of Home", async () => {
    const { getHomeReport } = await import("./home");
    const result = await getHomeReport({ range: "7d" });
    expect(result).toMatchObject({ ok: true, data: { apps: appCounts } });
    const urls = fetchMock.mock.calls.map(([url]) => String(url));
    expect(urls).toContain("https://api.test/home-metrics?range=7d");
    expect(urls.some((url) => url.includes("/tools-list"))).toBe(false);
  });

  it("counts the listed destinations when the API has no report", async () => {
    homeMetrics = { agentCount: 7 };
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { getHomeReport } = await import("./home");
    const result = await getHomeReport({ range: "24h" });
    expect(result).toMatchObject({
      ok: true,
      data: { apps: { total: 3, active: null, withIncident: null } },
    });
  });

  it("shows Home over all time, with nothing to compare it with", async () => {
    const { getHomeReport } = await import("./home");
    const result = await getHomeReport({ range: "all" });
    if (!result.ok) throw new Error(result.error);
    const { data } = result;
    expect(data.intents).toEqual({ successful: 3700, withIncident: 300 });
    expect(data.incidents).toBe(threats.length);
    expect(data.agents).toMatchObject({ active: 1, total: 7 });
    expect(data.apps).toEqual({ total: 3, active: null, withIncident: null });
    const cbac = data.signals.find(({ check }) => check === "cbac");
    expect(cbac).toMatchObject({ value: 2, previous: null });
    expect(cbac?.points.reduce((a, b) => a + b)).toBe(2);
    const urls = fetchMock.mock.calls.map(([url]) => String(url));
    // It has no all time and would answer without a report.
    expect(urls.some((url) => url.includes("/home-metrics"))).toBe(false);
  });

  it("counts whole days for a custom period", async () => {
    const { getHomeReport } = await import("./home");
    const result = await getHomeReport({ from: "2026-12-18", to: "2026-12-19" });
    if (!result.ok) throw new Error(result.error);
    expect(result.data.incidents).toBe(2);
    expect(result.data.agents.active).toBeNull();
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toContain(
      "https://api.test/home-metrics?from=2026-12-18&to=2026-12-19",
    );
    expect(result.data.axis).toEqual(["18 Dec", "19 Dec"]);
  });
});
