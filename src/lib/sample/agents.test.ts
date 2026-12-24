// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createContext, runInContext } from "node:vm";

import { describe, expect, it } from "vitest";

import { type RangeKey } from "@/lib/routes";

import {
  AGENT_SORTS,
  AGENT_TEAMS,
  agentActivity,
  type AgentDetail,
  type AgentFilters,
  type AgentRow,
  agoDays,
  agoMinutes,
  DEFAULT_AGENT_SORT,
  filterAgents,
  type FleetOverview,
  formatStamp,
  getAgent,
  getAgents,
  getFleetOverview,
} from "./agents";
import { ALL_AGENTS, DEMO_NOW } from "./core";

const RANGE_KEYS: readonly RangeKey[] = ["24h", "7d", "30d"];

async function rowsAt(range: RangeKey): Promise<readonly AgentRow[]> {
  const result = await getAgents({ range });
  if (!result.ok) throw new Error(result.error);
  return result.data;
}

async function detail(id: string, range: RangeKey): Promise<AgentDetail> {
  const result = await getAgent({ id, range });
  if (!result.ok) throw new Error(result.error);
  return result.data;
}

async function overview(range: RangeKey): Promise<FleetOverview> {
  const result = await getFleetOverview({ range });
  if (!result.ok) throw new Error(result.error);
  return result.data;
}

function row(rows: readonly AgentRow[], name: string): AgentRow {
  const found = rows.find((a) => a.name === name);
  if (!found) throw new Error(`no agent ${name}`);
  return found;
}

// ---- The prototype's own `data.js` + `agents.js`, run as-is, with the internals exposed for checking.

/** A `Date` whose local-time methods are UTC, so the prototype runs as if the viewer were in UTC. */
class UtcDate extends Date {
  override getHours() {
    return this.getUTCHours();
  }
  override setHours(hours: number) {
    return this.setUTCHours(hours);
  }
  override getDate() {
    return this.getUTCDate();
  }
  override setDate(date: number) {
    return this.setUTCDate(date);
  }
  override getDay() {
    return this.getUTCDay();
  }
  override toLocaleTimeString(locales?: string, options?: Intl.DateTimeFormatOptions) {
    return super.toLocaleTimeString(locales, { ...options, timeZone: "UTC" });
  }
  override toLocaleDateString(locales?: string, options?: Intl.DateTimeFormatOptions) {
    return super.toLocaleDateString(locales, { ...options, timeZone: "UTC" });
  }
  override toLocaleString(locales?: string, options?: Intl.DateTimeFormatOptions) {
    return super.toLocaleString(locales, { ...options, timeZone: "UTC" });
  }
}

const context = createContext({
  window: {},
  document: { addEventListener: () => undefined },
  location: { hash: "" },
  Date: UtcDate,
});
const read = (file: string) => readFileSync(join(process.cwd(), "public/prototype", file), "utf8");
runInContext(read("data.js"), context);
const EXPOSE = "window.AGENTS_PAGE = { open,";
const agentsJs = read("agents.js");
if (!agentsJs.includes(EXPOSE)) throw new Error("agents.js changed: update the test harness");
runInContext(
  agentsJs.replace(
    EXPOSE,
    "window.AGENTS_PAGE = { rows, filtered, credsOf, intentsOf, series, fleetSeries, st, SORTS, agoD, agoM, stamp, open,",
  ),
  context,
);

/** Evaluates `expression` against the prototype (`P` is its exposed internals) and returns plain JSON. */
function prototype(expression: string): unknown {
  const json: unknown = runInContext(
    `(() => { const P = window.AGENTS_PAGE; return JSON.stringify(${expression}); })()`,
    context,
  );
  if (typeof json !== "string") throw new Error(`Not JSON: ${expression}`);
  const value: unknown = JSON.parse(json);
  return value;
}

/** Our row in the prototype's shape. */
const protoRow = (a: AgentRow) => ({
  name: a.name,
  risk: a.risk,
  owner: a.owner,
  team: a.team,
  intents: a.intents,
  inter: a.interactions,
  inc: a.incidents,
  blocked: a.blocked,
  desc: a.description,
  caps: a.caps.map((c) => [c.app, c.what, c.access === "write" ? "w" : "r"]),
  pol: a.policy && {
    ...a.policy,
    at: new Date(a.policy.at).toISOString(),
    versions: a.policy.versions.map((v) => ({ ...v, at: new Date(v.at).toISOString() })),
  },
  ...(a.discovered ? { found: true } : {}),
});

const protoSeries = (s: {
  buckets: readonly { total: number; incidents: number; label: string }[];
}) => s.buckets.map((b) => ({ t: b.total, inc: b.incidents, l: b.label }));

const protoCred = (c: AgentDetail["credentials"][number]) => ({
  hash: c.hash,
  method: c.method,
  leg: c.leg,
  app: c.app,
  intents: c.intents,
  status: c.status,
  live: c.live,
  last: c.lastUsed,
});

/** Sets the prototype's list state (range, search, filters, sort) and keeps its rows in `window.ROWS`. */
function setState(range: RangeKey, query: AgentFilters = {}) {
  runInContext(
    `(() => { const s = window.AGENTS_PAGE.st; s.range = ${JSON.stringify(range)}; s.q = ${JSON.stringify(query.q ?? "")};
      s.sort = ${JSON.stringify(query.sort ?? "interactions")}; s.teams = new Set(${JSON.stringify(query.team ?? [])});
      s.hasInc = ${Boolean(query.inc)}; s.noOwner = ${Boolean(query.noowner)};
      window.ROWS = window.AGENTS_PAGE.rows(); })()`,
    context,
  );
}

/** Named agents plus a spread of generated ones. */
const SAMPLE_NAMES = [
  ...new Set(ALL_AGENTS.filter((_, i) => i < 20 || i % 97 === 0).map(([n]) => n)),
];

// ---- Tests

describe("pinned prototype numbers", () => {
  it("Code Assist Agent's current policy has 3 restricted lines", async () => {
    const policy = row(await rowsAt("30d"), "Code Assist Agent").policy;
    expect(policy?.restricted).toHaveLength(3);
    expect(policy?.versions).toHaveLength(4);
    expect(policy?.versions.at(-1)?.change).toBe("First upload");
  });

  it("getAgents at 30d has 1,284 rows with unique ids", async () => {
    const rows = await rowsAt("30d");
    expect(rows).toHaveLength(1284);
    expect(new Set(rows.map((a) => a.id)).size).toBe(1284);
  });

  it("default sort is Most interactions", async () => {
    expect(DEFAULT_AGENT_SORT).toBe("interactions");
    expect(AGENT_SORTS[DEFAULT_AGENT_SORT].label).toBe("Most interactions");
    expect(Object.values(AGENT_SORTS).map((s) => s.label)).toEqual([
      "Most interactions",
      "Most incidents",
      "Highest incident rate",
      "Name A–Z",
    ]);
    const sorted = filterAgents(await rowsAt("30d"));
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i - 1]?.interactions).toBeGreaterThanOrEqual(sorted[i]?.interactions ?? 0);
    }
  });

  it("results use the Agents demo clock", async () => {
    expect(await getAgents({ range: "24h" })).toMatchObject({ receivedAt: DEMO_NOW.agents });
  });
});

describe("ids", () => {
  it("are the slug of the name, numbered on repeats, the same in every range", async () => {
    const rows = await rowsAt("24h");
    expect(rows[0]?.id).toBe("code-assist-agent");
    expect(row(rows, "Okta Admin Agent").id).toBe("okta-admin-agent");
    const names = rows.map((a) => a.name);
    const repeated = names.find((n, i) => names.indexOf(n) !== i);
    expect(repeated).toBeDefined();
    const ids = rows.filter((a) => a.name === repeated).map((a) => a.id);
    expect(ids.slice(0, 2)).toEqual([repeated, `${repeated}-2`]);
    expect((await rowsAt("7d")).map((a) => a.id)).toEqual(rows.map((a) => a.id));
  });
});

describe("getAgent", () => {
  it("returns not_found for an unknown id", async () => {
    expect(await getAgent({ id: "nobody", range: "30d" })).toEqual({
      ok: false,
      error: "not_found",
    });
  });

  it("finds an agent by id and adds its detail", async () => {
    const a = await detail("code-assist-agent", "30d");
    expect(a.name).toBe("Code Assist Agent");
    expect(a.did).toMatch(/^did:adna:[0-9a-f]{8}…[0-9a-z]+$/);
    expect(a.activity.buckets).toHaveLength(30);
    expect(a.recentIntents).toHaveLength(200);
    expect(a.apps.map((x) => x.app)).toEqual(["GitHub", "Jira", "Notion"]);
    expect(a.credentials.map((c) => c.status)).toContain("Compromised");
  });

  it("tells a repeated name's agents apart", async () => {
    const rows = await rowsAt("30d");
    const names = rows.map((a) => a.name);
    const repeated = rows.filter((a, i) => names.indexOf(a.name) !== i)[0];
    if (!repeated) throw new Error("no repeated names");
    expect((await detail(repeated.id, "30d")).id).toBe(repeated.id);
  });

  it("starts with the agent's Home sample intents", async () => {
    const a = await detail("payments-agent", "24h");
    expect(a.recentIntents[0]).toMatchObject({
      id: "int_7b20e9",
      what: "Write supplier bank details",
      app: "SAP ERP · finance",
      by: "Dana Kim",
      result: "blocked",
    });
    expect(a.recentIntents[0]?.source?.inc?.id).toBe("INC-48213");
  });
});

describe("filterAgents", () => {
  it("searches name, description, owner and policy text, case-insensitively", async () => {
    const rows = await rowsAt("30d");
    expect(filterAgents(rows, { q: "FORCE-PUSH" }).map((a) => a.name)).toEqual([
      "Code Assist Agent",
    ]);
    expect(
      filterAgents(rows, { q: "dana kim" })
        .map((a) => a.name)
        .sort(),
    ).toEqual(["Finance Ops Agent", "Payments Agent"]);
  });

  it("filters by team, incidents and owner, and sorts by name", async () => {
    const rows = await rowsAt("24h");
    const legal = filterAgents(rows, { team: ["Legal"], sort: "name" });
    expect(legal.every((a) => a.team === "Legal")).toBe(true);
    expect(filterAgents(rows, { noowner: true }).every((a) => a.owner === null)).toBe(true);
    expect(filterAgents(rows, { inc: true }).every((a) => a.incidents > 0)).toBe(true);
    const named = filterAgents(rows, { sort: "name" }).map((a) => a.name);
    expect(named).toEqual([...named].sort((a, b) => a.localeCompare(b, "en-US")));
  });

  it("doesn't change the rows it is given", async () => {
    const rows = await rowsAt("24h");
    const before = rows.map((a) => a.id);
    filterAgents(rows, { sort: "name" });
    expect(rows.map((a) => a.id)).toEqual(before);
  });
});

describe("getFleetOverview", () => {
  it("adds up the fleet", async () => {
    const rows = await rowsAt("30d");
    const o = await overview("30d");
    expect(o.agents).toBe(1284);
    expect(o.intents).toBe(rows.reduce((s, a) => s + a.intents, 0));
    expect(o.tiers.map((t) => t.count)).toEqual([22, 96, 318, 848]);
    expect(o.withPolicy).toBe(16);
    expect(o.mostIncidents).toHaveLength(o.byTeam.length);
    expect(o.byTeam.map((t) => t.team).every((t) => AGENT_TEAMS.some((x) => x === t))).toBe(true);
    expect(o.activity.buckets.reduce((s, b) => s + b.total, 0)).toBeCloseTo(o.intents, -2);
  });
});

describe("same as the prototype's agents.js", { timeout: 20_000 }, () => {
  it("rows for every range", async () => {
    for (const range of RANGE_KEYS) {
      setState(range);
      expect((await rowsAt(range)).map(protoRow)).toEqual(prototype("P.rows()"));
    }
  });

  it("search, filters and sorts", async () => {
    const queries: AgentFilters[] = [
      {},
      { sort: "incidents" },
      { sort: "rate" },
      { sort: "name" },
      { q: "agent" },
      { q: "Do not" },
      { team: ["Finance", "HR"], sort: "rate" },
      { inc: true, noowner: true },
      { team: ["Engineering"], inc: true, sort: "incidents" },
    ];
    for (const range of RANGE_KEYS) {
      const rows = await rowsAt(range);
      for (const query of queries) {
        setState(range, query);
        expect(filterAgents(rows, query).map((a) => a.name)).toEqual(
          prototype("P.filtered(P.rows()).map(a => a.name)"),
        );
      }
    }
  });

  it("series, credentials and intents per agent", async () => {
    for (const range of RANGE_KEYS) {
      setState(range);
      const rows = await rowsAt(range);
      for (const name of SAMPLE_NAMES) {
        const a = await detail(row(rows, name).id, range);
        const at = JSON.stringify(name);
        expect(protoSeries(a.activity)).toEqual(
          prototype(`P.series(window.ROWS.find(a => a.name === ${at}))`),
        );
        expect(a.credentials.map(protoCred)).toEqual(
          prototype(`P.credsOf(window.ROWS.find(a => a.name === ${at})).map(({ i, ...c }) => c)`),
        );
        expect(
          a.recentIntents.map((x) => ({
            id: x.id,
            what: x.what,
            app: x.app,
            by: x.by,
            res: x.result,
            cred: x.credential.hash,
            ago: x.ago,
            real: x.source?.id ?? null,
          })),
        ).toEqual(
          prototype(`(() => { const a = window.ROWS.find(a => a.name === ${at}), c = P.credsOf(a);
            return P.intentsOf(a, c, Math.min(a.intents, 200)).map(x => ({ id: x.id, what: x.what, app: x.app,
              by: x.by, res: x.res, cred: x.cred.hash, ago: x.ago, real: x.real ? x.real.id : null })); })()`),
        );
      }
    }
  });

  it("fleet activity and compromised count", async () => {
    for (const range of RANGE_KEYS) {
      setState(range);
      const o = await overview(range);
      expect(protoSeries(o.activity)).toEqual(
        prototype(`P.fleetSeries(${o.intents}, ${o.incidents})`),
      );
      expect(o.compromised).toBe(
        prototype(
          "P.rows().filter(a => !a.found && P.credsOf(a).some(c => c.status === 'Compromised')).length",
        ),
      );
    }
  });

  it("time formats", () => {
    for (const days of [0, 0.4, 1, 2, 29, 30, 59, 60, 95, 400]) {
      const time = DEMO_NOW.agents - days * 864e5;
      expect(agoDays(time)).toBe(prototype(`P.agoD(new Date(${time}))`));
    }
    for (const minutes of [0.2, 5, 59.4, 60, 300, 1439, 1440, 5000, 43199, 43200, 100000]) {
      expect(agoMinutes(minutes)).toBe(prototype(`P.agoM(${minutes})`));
    }
    for (const time of [
      DEMO_NOW.agents,
      Date.UTC(2026, 6, 4, 0, 5, 9),
      Date.UTC(2026, 0, 1, 12, 0, 0),
    ]) {
      const theirs = prototype(`P.stamp(new Date(${time}))`);
      expect(formatStamp(time)).toBe(
        typeof theirs === "string" ? theirs.replace(/\s/g, " ") : theirs,
      );
    }
  });
});

describe("agentActivity", () => {
  it("has a bucket per hour or day, ending at the demo clock", () => {
    const a = { name: "Code Assist Agent", intents: 2400, incidents: 300 };
    const day = agentActivity(a, "24h");
    expect(day.unit).toBe("hour");
    expect(day.buckets).toHaveLength(24);
    expect(day.buckets.at(-1)?.label).toBe("09:42");
    const month = agentActivity(a, "30d");
    expect(month.unit).toBe("day");
    expect(month.buckets.map((b) => b.label).slice(-2)).toEqual(["9 Dec", "10 Dec"]);
  });
});
