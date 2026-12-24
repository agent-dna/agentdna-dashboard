// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createContext, runInContext } from "node:vm";

import { describe, expect, it } from "vitest";

import {
  AGENT_RISK,
  ALL_AGENTS,
  ALL_APPS,
  APP_RISK,
  customRange,
  DEMO_NOW,
  INTENTS,
  largestRemainder,
  PEOPLE,
  RANGES,
  rng,
  scaled,
  synthIntent,
  TEAM,
  USERS,
} from "./core";

// The prototype's own `data.js`, run as-is, to check the port against it.
const context = createContext({ window: {} });
runInContext(readFileSync(join(process.cwd(), "public/prototype/data.js"), "utf8"), context);
/** Evaluates `expression` against the prototype's `window.DATA` and returns it as plain JSON. */
function prototype(expression: string): unknown {
  const json: unknown = runInContext(`JSON.stringify(${expression})`, context);
  if (typeof json !== "string") throw new Error(`Not JSON: ${expression}`);
  const value: unknown = JSON.parse(json);
  return value;
}

describe("pinned prototype numbers", () => {
  it("24h split", () => {
    expect(RANGES["24h"].split).toEqual([2892, 1157, 771]);
  });

  it("1,284 agents and 214 apps", () => {
    expect(ALL_AGENTS).toHaveLength(1284);
    expect(ALL_APPS).toHaveLength(214);
  });

  it("largestRemainder of the 24h split sums to 100", () => {
    const shares = largestRemainder([2892, 1157, 771]);
    expect(shares).toEqual([60, 24, 16]);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(100);
  });

  it("synthIntent('blocked', 3) equals the prototype's", () => {
    expect(synthIntent("blocked", 3)).toEqual({
      id: "int_62ea8c",
      prompt: "Forward the board deck to my personal email",
      by: "elena",
      job: null,
      ago: 45.4,
      agents: ["Docs Assistant"],
      apps: ["Google Drive", "Gmail"],
      status: "blocked",
      open: true,
      synthetic: true,
      steps: [
        [
          "Docs Assistant",
          "Google Drive",
          "Action denied",
          "blocked",
          "DLP: confidential files to personal domains",
        ],
      ],
      inc: { id: "INC-48097", sev: "Low", title: "DLP: confidential files to personal domains" },
      policy: "DLP: confidential files to personal domains",
    });
  });
});

describe("same as the prototype's data.js", () => {
  it("people, team, intents, risk counts and ranges", () => {
    expect(PEOPLE).toEqual(prototype("window.DATA.PEOPLE"));
    expect(TEAM).toEqual(prototype("window.DATA.TEAM"));
    expect(INTENTS).toEqual(prototype("window.DATA.INTENTS"));
    expect(AGENT_RISK).toEqual(prototype("window.DATA.AGENT_RISK"));
    expect(APP_RISK).toEqual(prototype("window.DATA.APP_RISK"));
    expect(RANGES).toEqual(prototype("window.DATA.RANGES"));
  });

  it("every agent and app, generated tail included", () => {
    expect(ALL_AGENTS).toEqual(prototype("window.DATA.ALL_AGENTS"));
    expect(ALL_APPS).toEqual(prototype("window.DATA.ALL_APPS"));
  });

  it("scaled counts for every range", () => {
    for (const key of ["24h", "7d", "30d"] as const) {
      expect(ALL_AGENTS.map((agent) => scaled(agent, RANGES[key]))).toEqual(
        prototype(
          `window.DATA.ALL_AGENTS.map(a => window.DATA.scaled(a, window.DATA.RANGES['${key}']))`,
        ),
      );
      expect(ALL_APPS.map((app) => scaled(app, RANGES[key]))).toEqual(
        prototype(
          `window.DATA.ALL_APPS.map(a => window.DATA.scaled(a, window.DATA.RANGES['${key}']))`,
        ),
      );
    }
  });

  it("synthetic intents of every kind", () => {
    for (const kind of ["blocked", "incident", "completed", "all", "open"] as const) {
      const ours = Array.from({ length: 60 }, (_, i) => synthIntent(kind, i));
      expect(ours).toEqual(
        prototype(`Array.from({ length: 60 }, (_, i) => window.DATA.synthIntent('${kind}', i))`),
      );
    }
  });

  it("largestRemainder", () => {
    for (const parts of [
      [1, 1, 1],
      [0, 0, 0],
      [19820, 7236, 4404],
      [5, 3, 2, 1, 1],
    ]) {
      expect(largestRemainder(parts)).toEqual(
        prototype(`window.DATA.largestRemainder(${JSON.stringify(parts)})`),
      );
    }
  });

  it("USERS is PEOPLE without the scheduled job, in order", () => {
    expect(USERS).toEqual(Object.keys(PEOPLE).filter((key) => key !== "job"));
  });
});

describe("rng", () => {
  it("repeats for the same seed and stays in [0, 1)", () => {
    const a = rng(42);
    const b = rng(42);
    for (let i = 0; i < 100; i++) {
      const value = a();
      expect(value).toBe(b());
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe("scaled", () => {
  it("returns a copy of the 24h split at 24h", () => {
    const [codeAssist] = ALL_AGENTS;
    if (!codeAssist) throw new Error("no agents");
    expect(scaled(codeAssist, RANGES["24h"])).toEqual([760, 248, 112]);
    expect(scaled(codeAssist, RANGES["7d"])).toEqual([5118, 1670, 754]);
  });
});

describe("customRange", () => {
  it("labels and numbers for 12 Nov – 26 Nov", () => {
    const range = customRange(new Date("2026-11-12"), new Date("2026-11-26"));
    expect(range).toMatchObject({
      key: "custom",
      label: "from 12 Nov – 26 Nov",
      btn: "12 Nov – 26 Nov",
      short: "15 days",
      text: "12 Nov, 00:00 – 26 Nov, 23:59",
      days: 15,
    });
    const { split, open, factor, days } = range;
    expect({ split, open, factor, days }).toEqual(
      prototype(
        "(r => ({ split: r.split, open: r.open, factor: r.factor, days: r.days }))(window.DATA.customRange(new Date(2026, 10, 12), new Date(2026, 10, 26)))",
      ),
    );
  });

  it("a single day", () => {
    const day = new Date("2026-11-25");
    expect(customRange(day, day)).toMatchObject({ short: "1 day", days: 1 });
  });
});

describe("DEMO_NOW", () => {
  it("is the prototype's demo clock", () => {
    expect(new Date(DEMO_NOW.home).toISOString()).toBe("2026-11-26T10:02:00.000Z");
    expect(new Date(DEMO_NOW.intents).toISOString()).toBe("2026-12-10T09:42:00.000Z");
    expect(DEMO_NOW.agents).toBe(Date.parse("2026-12-10T09:42:00Z"));
  });
});
