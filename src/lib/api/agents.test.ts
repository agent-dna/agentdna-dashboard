import { expect, it, vi } from "vitest";

import { allTimeOf, timesOf } from "@/lib/ranges";

import { toAgentDetail, toAgents, toFleetReport } from "./agents";
import type { Intent } from "./intents";
import type { Threat } from "./threats";

vi.mock("server-only", () => ({}));

const HOUR = 3_600_000;
const now = Date.parse("2026-10-10T12:30:00Z");
const times = timesOf({ range: "7d" }, now);
const at = (hoursAgo: number) => new Date(now - hoursAgo * HOUR).toISOString();

const intent = (intentID: string, hoursAgo: number, threatCount = 0): Intent => ({
  intentID,
  titleFull: `Prompt ${intentID}`,
  status: "completed",
  threatCount,
  threatDetected: threatCount > 0,
  warnings: [],
  apps: [{ did: "stripe", name: "Stripe" }],
  agentsCount: 1,
  interactionsCount: 2,
  initiatorDID: "did-ana",
  initiatorName: "Ana",
  startedAt: at(hoursAgo),
  lastInteractionAt: at(hoursAgo),
});

const threat = (id: string, hoursAgo: number, more: Partial<Threat> = {}): Threat => ({
  id,
  intentId: "i1",
  intent: undefined,
  code: 1,
  title: "Policy violation",
  severity: "H",
  check: "cbac",
  from: { did: "finance", name: "Finance" },
  to: { did: "stripe", name: "Stripe" },
  time: now - hoursAgo * HOUR,
  message: "",
  ...more,
});

const record = (agentID: string, hoursAgo: number) => ({
  agentID,
  agentName: agentID,
  createdAt: at(hoursAgo),
  deployer: agentID === "finance" ? "did-ana-old" : "",
  policy: "",
  totalInteractions: 100,
  totalThreats: 4,
  score: 96,
});

// Two in the range, one in the week before.
const threats = [
  threat("t1", 1, { severity: "C", intent: intent("i1", 2, 2) }),
  threat("t2", 30, { to: { did: "hr", name: "HR" }, title: "Bad signature", check: null }),
  threat("t3", 24 * 9, { intentId: "i3" }),
];

const agents = toAgents({
  records: [record("hr", 24), record("finance", 24 * 60)],
  graph: {
    agents: [{ agentDID: "finance", agentName: "finance", revoked: false }],
    apps: [{ appDID: "stripe", appName: "Stripe" }],
    agentAppEdges: ["stripe", "stripe-2"].map((to, index) => ({
      from: "finance",
      to,
      count: index ? 9 : 3,
      elevated: 0,
      flagged: 0,
      lastAt: at(1),
    })),
  },
  revokedIds: new Set(["hr"]),
  people: [
    {
      userID: "did-ana",
      email: "ana@example.com",
      userName: "Ana",
      name: "Ana",
      dids: ["did-ana", "did-ana-old"],
      createdAt: at(1000),
      totalIntents: 1,
      totalThreats: 1,
      accessAgentCount: 1,
    },
  ],
  threats: threats.filter(({ time }) => time >= times.start),
});

it("joins the agents with their calls, incidents and owner", () => {
  const [finance, hr] = agents;
  expect(finance).toMatchObject({
    id: "finance",
    owner: "Ana",
    ran: true,
    isRevoked: false,
    calls: 12,
    incidents: 2,
    bySeverity: { C: 1, H: 1, M: 0, L: 0 },
  });
  expect(finance?.apps.map(({ id }) => id)).toEqual(["stripe-2", "stripe"]);
  expect(hr).toMatchObject({ id: "hr", owner: null, ran: false, isRevoked: true, calls: 0 });
});

it("compares the fleet with the period before", () => {
  const report = toFleetReport(
    agents,
    [...threats, threat("t4", 3, { from: { did: "x", name: "X" } })],
    times,
  );
  expect(report).toMatchObject({
    incidents: 3,
    previous: { agents: 1, incidents: 1, criticalIncidents: 0 },
    // Callers that aren't an agent in the list are left out.
    topAgents: [{ id: "finance", incidents: 2, byCheck: { grade: 0, cbac: 1, safe: 0 } }],
  });
  expect(report.criticalPerSlot.map(({ count }) => count).reduce((a, b) => a + b)).toBe(1);
});

it("splits an agent's intents and incidents into the range and the period before", () => {
  const input = {
    agents,
    id: "finance",
    info: {
      deployerName: "",
      revoked: true,
      policy: "- No payouts",
      applicationsInteracted: [
        { applicationName: "Stripe", credentials: [{ credentialID: "k1" }] },
      ],
      credentials: {
        list: [
          {
            credentialID: "k1",
            authMethod: "OAuth",
            intentCount: 3,
            lastUsedAt: null,
            status: { value: "flagged" as const },
          },
        ],
      },
    },
    intents: [intent("i1", 2, 2), intent("i2", 50), intent("i3", 24 * 9, 1)],
    threats,
    times,
    now,
  };
  const detail = toAgentDetail(input);
  expect(detail).toMatchObject({
    agent: { owner: "Ana", isRevoked: true, policy: "- No payouts" },
    place: { position: 1, total: 2, previous: null, next: "hr" },
    intentCounts: { all: 2, withIncident: 1 },
    previousIntentCounts: { all: 1, withIncident: 1 },
    incidents: [
      { id: "t1", target: "Stripe", startedBy: "Ana", minutesAgo: 60 },
      { id: "t2", target: "HR", startedBy: null },
    ],
    credentials: [{ id: "k1", apps: ["Stripe"], status: "flagged", lastUsedMinutesAgo: null }],
  });
  expect(detail?.errors.map(({ name }) => name)).toEqual(["Policy violation", "Bad signature"]);
  const sum = (key: "intents" | "incidents") =>
    detail?.trend.reduce((total, slot) => total + slot[key], 0);
  expect([sum("intents"), sum("incidents")]).toEqual([2, 2]);
  expect(toAgentDetail({ ...input, id: "nobody" })).toBeNull();

  // All time: everything counts, per week, and there is nothing to compare with.
  const all = toAgentDetail({ ...input, times: allTimeOf([now - 24 * 9 * HOUR], now) });
  expect(all).toMatchObject({
    intentCounts: { all: 3, withIncident: 2 },
    previousIntentCounts: null,
  });
  expect(all?.intents.map(({ id }) => id)).toEqual(["i1", "i2", "i3"]);
  expect(all?.trend.map((slot) => slot.intents)).toEqual([0, 0, 0, 0, 1, 2]);
});
