import { describe, expect, it, vi } from "vitest";

import { timesOf } from "@/lib/ranges";

import type { Intent } from "./intents";
import type { Threat } from "./threats";
import type { UserSources } from "./users";

vi.mock("server-only", () => ({}));

const { toCredentials, toUserActivity, toUserList, withPerson } = await import("./users");

const DAY = 86_400_000;
const now = Date.UTC(2026, 11, 20, 12);
const daysAgo = (days: number) => new Date(now - days * DAY).toISOString();
const mail = { did: "did:mail", name: "Mail" };
const bot = { did: "did:bot", name: "Bot" };

const intent = (intentID: string, initiatorDID: string, days: number): Intent => ({
  intentID,
  titleFull: `Prompt ${intentID}`,
  status: "completed",
  threatCount: 0,
  threatDetected: false,
  warnings: [],
  apps: [mail],
  agentsCount: 1,
  interactionsCount: 2,
  initiatorDID,
  initiatorName: "",
  startedAt: daysAgo(days),
  lastInteractionAt: daysAgo(days),
});
const threat = (of: Intent, change: Partial<Threat> = {}): Threat => ({
  id: `threat-${of.intentID}`,
  intentId: of.intentID,
  intent: of,
  code: 2003,
  title: "Chain check failed",
  severity: "C",
  check: "grade",
  from: bot,
  to: mail,
  time: Date.parse(of.startedAt),
  message: "",
  ...change,
});

const a = intent("a", "did:dana", 1);
const b = intent("b", "did:dana2", 2);
const old = intent("old", "did:dana", 9);
const job = intent("job", "did:job", 1);

const person = { userName: "", createdAt: daysAgo(90), totalIntents: 0, totalThreats: 0 };
const sources = {
  people: [
    // Dana changed DID, so has two.
    {
      ...person,
      userID: "did:dana",
      email: "dana@corp.test",
      name: "Dana",
      accessAgentCount: 1,
      dids: ["did:dana", "did:dana2"],
    },
    {
      ...person,
      userID: "",
      email: "new@corp.test",
      name: "new@corp.test",
      accessAgentCount: 0,
      dids: [],
    },
  ],
  agents: [
    { agentID: "did:bot", agentName: "Bot", deployer: "did:dana" },
    { agentID: "did:idle", agentName: "Idle", deployer: "did:dana2" },
  ],
  active: [
    { userDID: "did:dana", lastActiveAt: daysAgo(1), agentEdges: [{ to: "did:bot", count: 3 }] },
    { userDID: "did:dana2", lastActiveAt: daysAgo(2), agentEdges: [{ to: "did:bot", count: 2 }] },
  ],
  everActive: [{ userDID: "did:dana", lastActiveAt: daysAgo(1), agentEdges: [] }],
  intents: [a, job, b, old],
  threats: [
    threat(a),
    threat(a, { id: "low", severity: "L", from: mail, to: bot }),
    threat(job),
    threat(old),
  ],
  times: timesOf({ range: "7d" }, now),
  now,
  viewer: { email: "new@corp.test", isAdmin: false },
} as unknown as UserSources;

describe("toUserList", () => {
  const list = toUserList(sources);
  const [dana, newcomer] = list.users;

  it("adds up all DIDs of a person, only in the range", () => {
    expect(dana).toMatchObject({
      id: "did:dana",
      agents: [{ id: "did:bot", name: "Bot", calls: 5 }],
      intents: 2,
      incidents: 2,
      criticalIncidents: 1,
      incidentRate: 50,
      lastActiveMinutesAgo: 1440,
    });
    expect(list).toMatchObject({ previousIncidents: 1, otherIncidents: 1, incidentRate: 50 });
  });

  it("uses the email address of a person without a DID", () => {
    expect(newcomer).toMatchObject({ id: "new@corp.test", intents: 0, lastActiveMinutesAgo: null });
  });

  it("marks what the viewer can't see", () => {
    expect(list.users.map((user) => [user.isYou, user.isVisible])).toEqual([
      [false, false],
      [true, true],
    ]);
    const admin = toUserList({ ...sources, viewer: { email: "new@corp.test", isAdmin: true } });
    expect(admin.users.every((user) => user.isVisible)).toBe(true);
  });
});

it("collects a user's activity", () => {
  const [dana] = toUserList(sources).users;
  if (!dana) throw new Error("no user");
  const activity = toUserActivity(dana, sources);
  expect(activity).toMatchObject({
    deployedAgents: 2,
    bySeverity: { C: 1, H: 0, M: 0, L: 1 },
    agents: [
      { id: "did:bot", calls: 5, incidents: 2, deployedBy: "Dana", isDeployedByUser: true },
      { id: "did:idle", calls: 0, incidents: 0 },
    ],
    incidents: [
      { agent: { id: "did:bot" }, app: "Mail" },
      { agent: { id: "did:bot" }, app: "Mail" },
    ],
  });
  expect(activity.intents.map(({ id }) => id)).toEqual(["a", "b"]);
  // One slot per day. Both incidents were yesterday.
  expect(activity.trend).toHaveLength(7);
  expect(activity.trend.map(({ bySeverity: { C, H, M, L } }) => [C, H, M, L].join(""))).toEqual([
    ...Array<string>(6).fill("0000"),
    "1001",
  ]);
});

it("names the applications a credential was used for", () => {
  const credential = {
    credentialID: "c1",
    authMethod: "oauth",
    intentCount: 4,
    lastUsedAt: null,
    status: { value: "flagged" as const },
  };
  expect(
    toCredentials(
      {
        applicationsInteracted: [
          { applicationName: "Mail", credentials: [{ credentialID: "c1" }] },
          { applicationName: "Files", credentials: [] },
        ],
        credentials: { list: [credential] },
      },
      now,
    ),
  ).toEqual([
    {
      id: "c1",
      method: "oauth",
      apps: ["Mail"],
      status: "flagged",
      intents: 4,
      lastUsedMinutesAgo: null,
    },
  ]);
});

it("shows intents of agents the user deployed, with who started them", () => {
  const [dana] = toUserList(sources).users;
  if (!dana) throw new Error("no user");
  const used = { ...job, initiatorName: "Eve" };
  const activity = toUserActivity(dana, sources, [used, a, old]);
  expect(activity.intents.map(({ id, startedBy }) => `${id} ${startedBy}`).toSorted()).toEqual([
    "a Dana",
    "b Dana",
    "job Eve",
  ]);
  // Their own incidents stay their own.
  expect(activity.incidents).toHaveLength(2);
});

it("adds DIDs the list leaves out, and people it doesn't have", () => {
  const info = (email: string, dids: string[]) => ({
    user: { email, dids, userID: dids[0] ?? "", displayName: "Ada", createdAt: daysAgo(1) },
  });
  const [dana] = withPerson(sources.people, info("dana@corp.test", ["did:dana", "did:first"]));
  expect(dana?.dids).toEqual(["did:dana", "did:dana2", "did:first"]);
  const people = withPerson(sources.people, info("ada@corp.test", ["did:ada"]));
  expect(people.at(-1)).toMatchObject({ name: "Ada", email: "ada@corp.test", dids: ["did:ada"] });
});
