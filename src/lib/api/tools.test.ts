import { describe, expect, it, vi } from "vitest";

import { timesOf } from "@/lib/ranges";

import type { Intent } from "./intents";
import type { Threat } from "./threats";

vi.mock("server-only", () => ({}));

const { toToolIntents, toToolList } = await import("./tools");

const DAY = 86_400_000;
const now = Date.UTC(2026, 11, 20, 12);
const mail = { did: "did:mail", name: "Mail" };
const files = { did: "did:files", name: "Files" };
const bot = { did: "did:bot", name: "Bot" };

const intent = (intentID: string, apps: Intent["apps"]): Intent => ({
  intentID,
  titleFull: `Prompt ${intentID}`,
  status: "completed",
  threatCount: 0,
  threatDetected: false,
  warnings: [],
  apps,
  agentsCount: 1,
  interactionsCount: 2,
  initiatorDID: "did:dana",
  initiatorName: "Dana Kim",
  startedAt: new Date(now - DAY).toISOString(),
  lastInteractionAt: new Date(now - DAY).toISOString(),
});
const threat = (id: string, change: Partial<Threat>): Threat => ({
  id,
  intentId: "a",
  intent: undefined,
  code: 2003,
  title: "Chain check failed",
  severity: "C",
  check: "grade",
  from: bot,
  to: mail,
  time: now - DAY,
  message: "",
  ...change,
});

const intents = [intent("a", [mail, files]), intent("b", [mail]), intent("c", [])];
const threats = [
  threat("1", {}),
  threat("2", { from: mail, to: bot, code: 9, title: "Timeout", check: null }),
  threat("3", {}),
  threat("old", { time: now - 10 * DAY, check: "cbac" }),
  threat("elsewhere", { to: { did: "did:other", name: "Other" } }),
];

describe("toToolList", () => {
  const list = toToolList({
    records: [
      { toolDID: mail.did, toolName: "Mail" },
      { toolDID: files.did, toolName: "" },
    ] as unknown as Parameters<typeof toToolList>[0]["records"],
    graph: {
      agents: [{ agentDID: bot.did, agentName: "Bot", revoked: false }],
      apps: [],
      agentAppEdges: [
        { from: bot.did, to: mail.did, count: 7, elevated: false, flagged: false, lastAt: "" },
      ],
    } as unknown as Parameters<typeof toToolList>[0]["graph"],
    intents,
    threats,
    times: timesOf({ range: "7d" }, now),
  });
  const [first, second] = list.tools;

  it("counts what happened at each tool, whichever side it was on", () => {
    expect(first).toMatchObject({
      name: "Mail",
      agents: [{ id: bot.did, name: "Bot", calls: 7 }],
      calls: 7,
      intents: 2,
      incidents: 3,
      incidentRate: 50,
      byCheck: { grade: 2, cbac: 0, safe: 0, other: 1 },
      previousByCheck: { grade: 0, cbac: 1, safe: 0, other: 0 },
      topError: { code: 2003, count: 2, level: "c" },
    });
    expect(second).toMatchObject({ name: files.did, intents: 1, incidents: 0, topError: null });
  });

  it("counts an intent with two tools once", () => {
    expect(list.intents).toBe(2);
    expect(list.trends.grade.reduce((sum, point) => sum + point.value, 0)).toBe(2);
  });
});

it("lists a tool's intents with only the incidents at that tool", () => {
  const rows = toToolIntents(mail.did, intents, threats.slice(0, 1), now);
  expect(rows.map((row) => [row.id, row.incidents.length, row.minutesAgo])).toEqual([
    ["a", 1, 1440],
    ["b", 0, 1440],
  ]);
});

describe("an incident whose intent doesn't list the tool", () => {
  const stopped = threat("stopped", { intentId: "c", to: files });

  it("counts in the share of intents", () => {
    const listOf = (count: number, incidents: Threat[]) =>
      toToolList({
        records: [{ toolDID: files.did, toolName: "Files" }] as unknown as Parameters<
          typeof toToolList
        >[0]["records"],
        graph: { agents: [], apps: [], agentAppEdges: [] },
        intents: [
          ...Array.from({ length: count }, (_, index) => intent(`ok-${index}`, [files])),
          intent("c", []),
          intent("d", []),
        ],
        threats: incidents,
        times: timesOf({ range: "7d" }, now),
      });
    const list = listOf(8, [stopped, { ...stopped, id: "other", intentId: "d" }]);
    expect(list).toMatchObject({ intents: 10, incidentRate: 20 });
    expect(list.tools[0]).toMatchObject({ intents: 10, incidents: 2, incidentRate: 20 });
    // Two incidents in one intent are still one intent.
    expect(listOf(1, [stopped, { ...stopped, id: "again" }])).toMatchObject({
      intents: 2,
      incidentRate: 50,
    });
  });

  it("is listed on the tool's page, also when it started before the range", () => {
    const older = { ...intent("older", []), startedAt: new Date(now - 9 * DAY).toISOString() };
    const rows = toToolIntents(
      files.did,
      intents,
      [stopped, { ...stopped, id: "late", intentId: "older", intent: older }],
      now,
    );
    expect(rows.map((row) => [row.id, row.incidents.length])).toEqual([
      ["a", 0],
      ["c", 1],
      ["older", 1],
    ]);
  });
});
