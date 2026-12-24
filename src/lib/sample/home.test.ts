// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createContext, runInContext } from "node:vm";

import { describe, expect, it } from "vitest";

import type { ApiResult } from "@/lib/api/types";

import { DEMO_NOW } from "./core";
import {
  customRangeError,
  getEntityRanking,
  getIncidents,
  getIntentSummary,
  getMetrics,
  type HomeRange,
  isIsoDay,
  parseHomeRange,
  ticksFor,
} from "./home";

const H24: HomeRange = { key: "24h" };
const D7: HomeRange = { key: "7d" };
const D30: HomeRange = { key: "30d" };
/** The Custom popover's default: 12–26 Nov (15 days). */
const CUSTOM: HomeRange = { key: "custom", from: "2026-11-12", to: "2026-11-26" };

async function data<T>(result: Promise<ApiResult<T>>): Promise<T> {
  const value = await result;
  if (!value.ok) throw new Error(value.error);
  expect(value.receivedAt).toBe(DEMO_NOW.home);
  return value.data;
}

/** Runs the part of the prototype's `app.js` from `start` up to `end` and returns `expression` as JSON. */
function prototype(start: string, end: string, expression: string): unknown {
  const source = readFileSync(join(process.cwd(), "public/prototype/app.js"), "utf8");
  const from = source.indexOf(start);
  const to = source.indexOf(end, from);
  if (from < 0 || to < 0) throw new Error(`Not found in app.js: ${start} … ${end}`);
  const json: unknown = runInContext(
    `${source.slice(from, to)};JSON.stringify(${expression})`,
    createContext({}),
  );
  if (typeof json !== "string") throw new Error(`Not JSON: ${expression}`);
  const value: unknown = JSON.parse(json);
  return value;
}

describe("parseHomeRange", () => {
  it("defaults to 24h", () => {
    expect(parseHomeRange({})).toEqual({ key: "24h" });
    expect(parseHomeRange({ range: "1y" })).toEqual({ key: "24h" });
  });

  it("reads a preset", () => {
    expect(parseHomeRange({ range: "7d" })).toEqual({ key: "7d" });
    expect(parseHomeRange({ range: ["30d", "7d"] })).toEqual({ key: "30d" });
  });

  it("reads a custom range, which wins over the preset", () => {
    expect(parseHomeRange({ from: "2026-11-12", to: "2026-11-26", range: "7d" })).toEqual(CUSTOM);
    expect(parseHomeRange({ from: "2026-11-26", to: "2026-11-26" })).toEqual({
      key: "custom",
      from: "2026-11-26",
      to: "2026-11-26",
    });
  });

  it("allows up to 90 days, not 91", () => {
    expect(parseHomeRange({ from: "2026-08-28", to: "2026-11-26" }).key).toBe("custom");
    expect(parseHomeRange({ from: "2026-08-27", to: "2026-11-26" })).toEqual({ key: "24h" });
  });

  it("ignores a broken custom range and falls back to the preset", () => {
    expect(parseHomeRange({ from: "2026-11-26", to: "2026-11-12", range: "7d" })).toEqual(D7);
    expect(parseHomeRange({ from: "2026-11-12" })).toEqual(H24);
    expect(parseHomeRange({ from: "2026-02-30", to: "2026-03-02" })).toEqual(H24);
    expect(parseHomeRange({ from: "12/11/2026", to: "2026-11-26" })).toEqual(H24);
  });
});

describe("customRangeError", () => {
  it("gives the prototype's messages", () => {
    expect(customRangeError("", "2026-11-26")).toBe("Pick both dates.");
    expect(customRangeError("2026-11-26", "2026-11-12")).toBe("“From” must be on or before “To”.");
    expect(customRangeError("2026-08-01", "2026-11-26")).toBe("Pick 90 days or fewer.");
    expect(customRangeError("2026-11-12", "2026-11-26")).toBeNull();
  });

  it("isIsoDay accepts real days only", () => {
    expect(isIsoDay("2024-02-29")).toBe(true);
    expect(isIsoDay("2026-02-29")).toBe(false);
    expect(isIsoDay("2026-1-5")).toBe(false);
  });
});

describe("getIntentSummary", () => {
  it("24h: 4,820 intents, 60 / 24 / 16 %", async () => {
    const summary = await data(getIntentSummary({ range: H24 }));
    expect(summary.split).toEqual([2892, 1157, 771]);
    expect(summary.total).toBe(4820);
    expect(summary.percents).toEqual([60, 24, 16]);
    expect(summary.open).toBe(312);
    expect(summary.range).toEqual({
      key: "24h",
      label: "in the last 24h",
      short: "last 24h",
      text: "25 Nov, 10:02 – 26 Nov, 10:02",
      days: 1,
      button: null,
    });
    expect(summary.critical.intentId).toBe("int_crit01");
  });

  it("a custom range has its button text and day count", async () => {
    const summary = await data(getIntentSummary({ range: CUSTOM }));
    expect(summary.range).toMatchObject({
      key: "custom",
      label: "from 12 Nov – 26 Nov",
      button: "12 Nov – 26 Nov",
      short: "15 days",
      days: 15,
    });
    expect(summary.split).toEqual([41593, 16039, 10330]);
    expect(summary.percents.reduce((a, b) => a + b, 0)).toBe(100);
  });
});

describe("getIncidents", () => {
  it("7d total is incidents + blocked", async () => {
    const list = await data(getIncidents({ range: D7 }));
    expect(list.total).toBe(7236 + 4404);
    expect(list.count).toBe(11640);
    expect(list.rangeLabel).toBe("in the last 7 days");
    expect(list.categories.map((c) => c.count)).toEqual([11640, 2222, 1884, 1455, 1111]);
  });

  it("24h pills: Whitelist Error is 368", async () => {
    const list = await data(getIncidents({ range: H24, category: "whitelist" }));
    expect(list.categories).toEqual([
      { key: "all", label: "All", count: 1928 },
      { key: "whitelist", label: "Whitelist Error", count: 368 },
      { key: "mcp", label: "MCP Tool Exec Error", count: 312 },
      { key: "gap", label: "Gap Allow", count: 241 },
      { key: "host", label: "New host / unknown", count: 184 },
    ]);
    expect(list.count).toBe(368);
    expect(list.rows.map((row) => row.id)).toEqual(["inc_w1", "inc_w2", "inc_w3", "inc_w4"]);
  });

  it("sorts by newest or by risk, then newest", async () => {
    const newest = await data(getIncidents({ range: H24 }));
    expect(newest.rows.map((row) => row.id)).toEqual(["inc_w1", "inc_h1", "inc_m1", "inc_t1"]);
    const severity = await data(getIncidents({ range: H24, sort: "severity" }));
    expect(severity.rows.map((row) => row.id)).toEqual(["inc_w1", "inc_m1", "inc_t1", "inc_w2"]);
  });

  it("rows lead with the affected agent and app, with risks for the tooltip", async () => {
    const list = await data(getIncidents({ range: H24 }));
    const first = list.rows[0];
    expect(first?.agents).toEqual(["Mail Agent", "Finance Ops Agent", "Payroll Agent"]);
    expect(first?.agentRisks).toEqual([null, "C", null]);
    expect(first?.appRisks).toEqual(["M", "M"]);
    expect(first).toMatchObject({ hitAgent: true, hitApp: false, noReach: true });
  });

  it("rows equal the prototype's INCIDENTS after its lead and HIT passes", async () => {
    const expected = prototype(
      "const st = (agent",
      "const INC_CATS",
      "INCIDENTS.map(({ id, agents, apps, hitAgent, hitApp, noReach }) => ({ id, agents, apps, hitAgent, hitApp, noReach }))",
    );
    const categories = ["whitelist", "mcp", "gap", "host"] as const;
    const all = [
      ...(await data(getIncidents({ range: H24 }))).rows,
      ...(
        await Promise.all(
          categories.map((category) => data(getIncidents({ range: H24, category }))),
        )
      ).flatMap((list) => list.rows),
    ];
    if (!Array.isArray(expected)) throw new Error("expected an array");
    for (const row of all) {
      expect(expected).toContainEqual({
        id: row.id,
        agents: row.agents,
        apps: row.apps,
        hitAgent: row.hitAgent,
        hitApp: row.hitApp,
        noReach: row.noReach,
      });
    }
  });
});

describe("getEntityRanking", () => {
  it("24h: top agent by Most used is Code Assist Agent", async () => {
    const ranking = await data(getEntityRanking({ kind: "agents", range: H24, mode: "used" }));
    if (ranking.kind !== "agents") throw new Error("expected agents");
    expect(ranking.rows.map((row) => [row.name, row.value])).toEqual([
      ["Code Assist Agent", 1120],
      ["Support Triage Agent", 940],
      ["Finance Ops Agent", 610],
      ["Sales Copilot", 540],
      ["Data Query Agent", 420],
    ]);
    expect(ranking.rows[0]).toMatchObject({ owner: "Leo Martin", team: "Engineering" });
    expect(ranking.total).toBe(1284);
    expect(ranking.count).toBe(1284);
    expect(ranking.active).toEqual({ C: 20, H: 67, M: 143, L: 212, total: 442 });
    expect(ranking.ticks).toEqual([5, 15, 32, 48]);
  });

  it("7d agents by Most incidents", async () => {
    const ranking = await data(getEntityRanking({ kind: "agents", range: D7, mode: "incidents" }));
    expect(ranking.rows.map((row) => [row.name, row.value])).toEqual([
      ["Code Assist Agent", 2424],
      ["Finance Ops Agent", 2094],
      ["Support Triage Agent", 1667],
      ["Data Query Agent", 1476],
      ["Sales Copilot", 1210],
    ]);
    expect(ranking.rows[0]?.split).toEqual([5118, 1670, 754]);
  });

  it("filters by risk; the footer counts the active ones of that risk", async () => {
    const ranking = await data(getEntityRanking({ kind: "agents", range: D30, risk: "C" }));
    expect(ranking.rows.map((row) => row.name)).toEqual([
      "Finance Ops Agent",
      "Data Query Agent",
      "Payments Agent",
      "agent-7f3a",
      "agent-af2a",
    ]);
    expect(ranking.count).toBe(22);
  });

  it("apps at 30d", async () => {
    const used = await data(getEntityRanking({ kind: "apps", range: D30 }));
    if (used.kind !== "apps") throw new Error("expected apps");
    expect(used.rows[0]).toEqual({
      name: "Salesforce",
      risk: "H",
      kind: "CRM",
      split: [783786, 26030, 11569],
      value: 821385,
    });
    expect(used.total).toBe(214);
    expect(used.active).toEqual({ C: 12, H: 36, M: 60, L: 67, total: 175 });
    const incidents = await data(getEntityRanking({ kind: "apps", range: D30, mode: "incidents" }));
    expect(incidents.rows.map((row) => row.name).slice(0, 2)).toEqual([
      "Postgres · customers",
      "GitHub",
    ]);
  });

  it("a 15-day custom range uses the month shares", async () => {
    const ranking = await data(getEntityRanking({ kind: "agents", range: CUSTOM }));
    expect(ranking.active.total).toBe(994);
    expect(ranking.rows[1]?.name).toBe("Support Triage Agent");
  });
});

describe("getMetrics", () => {
  it("24h", async () => {
    const metrics = await data(getMetrics({ range: H24 }));
    expect(metrics.map((m) => [m.key, m.value, m.desc])).toEqual([
      ["untrusted", 9, "caused 184 incidents in the last 24h"],
      ["creds", 20, "used in 47 incidents in the last 24h"],
      ["approvals", 3, "waiting for you now · oldest 26h"],
      ["idp", 214, "signed in without IDP, last 24h"],
    ]);
    expect(metrics.map((m) => m.ticks)).toEqual([
      [21, 27],
      [14, 34],
      [16, 32],
      [6, 42],
    ]);
    expect(metrics[3]?.split).toEqual([
      { value: 27, label: "Hit an incident" },
      { value: 187, label: "No incident" },
    ]);
  });

  it("7d and 30d scale the incident counts; Logins without IDP is 388 / 512", async () => {
    const week = await data(getMetrics({ range: D7 }));
    expect(week[0]?.desc).toBe("caused 1,021 incidents in the last 7 days");
    expect(week[1]?.desc).toBe("used in 261 incidents in the last 7 days");
    expect(week[3]?.value).toBe(388);
    const month = await data(getMetrics({ range: D30 }));
    expect(month[3]?.value).toBe(512);
    expect(month[3]?.split[0].value).toBe(94);
    expect(month[3]?.ticks).toEqual([9, 39]);
  });

  it("a custom range scales incidents and keeps the 24h IDP numbers, as the prototype", async () => {
    const metrics = await data(getMetrics({ range: CUSTOM }));
    expect(metrics[0]?.desc).toBe("caused 2,205 incidents from 12 Nov – 26 Nov");
    expect(metrics[3]?.desc).toBe("signed in without IDP, 15 days");
    expect(metrics[3]?.value).toBe(214);
  });
});

describe("ticksFor", () => {
  const cases: [number[], number][] = [
    [[4, 5], 48],
    [[20, 67, 143, 212], 100],
    [[0, 0], 48],
    [[1, 0, 0, 1000], 10],
    [[1, 1, 1, 1, 1], 3],
    [[22, 91, 270, 611], 100],
    [[1, 999999], 48],
  ];

  it.each(cases)("%j in %i ticks sums to the strip size", (parts, size) => {
    expect(ticksFor(parts, size).reduce((a, b) => a + b, 0)).toBe(size);
  });

  it("matches the prototype's ticksFor", () => {
    for (const [parts, size] of cases) {
      expect(ticksFor(parts, size)).toEqual(
        prototype(
          "function ticksFor",
          "const tickIs",
          `ticksFor(${JSON.stringify(parts)}, ${size})`,
        ),
      );
    }
  });

  it("gives every non-zero part a tick", () => {
    expect(ticksFor([1, 0, 0, 1000], 10)).toEqual([1, 0, 0, 9]);
  });

  it("no parts, no ticks", () => {
    expect(ticksFor([], 48)).toEqual([]);
  });
});
