import { describe, expect, it } from "vitest";

import type { Evidence, IntentInfo, Interaction } from "@/lib/api/intent-info";

import { cardStateOf, ringedNodes } from "./card";
import { toIntentFlow } from "./from-api";
import { reducePlayback, startPlayback } from "./playback";
import { testInfo } from "./test-info";

const GATEWAY = "gateway-did";
const nameOf = (did: string) => (did === GATEWAY ? "adna-gateway" : did);

const evidence = (source: string, overrides: Partial<Evidence> = {}): Evidence => ({
  source,
  destination: "did:adna:validation-service",
  authMethod: "bearer_jwt",
  credentialID: "key-1",
  authStatus: "accepted",
  keyVersion: "v1",
  observedAt: "",
  checks: [],
  resInfo: { name: "", keyHash: "" },
  ...overrides,
});
const support = { name: "Support MCP", keyHash: "abc" };
const checks = [
  { type: "grade", status: "passed", message: "" },
  { type: "cbac", status: "failed", message: "Not what was asked" },
  { type: "safelist", status: "skipped", message: "" },
];

const step = (
  place: string,
  from: string,
  to: string,
  authEvidence: Evidence[] = [],
  overrides: Partial<Interaction> = {},
): Interaction => ({
  ...testInfo.interactions[0]!,
  interactionID: `Qm1-${place}`,
  type: "delegate",
  from,
  fromName: nameOf(from),
  to,
  toName: nameOf(to),
  authEvidence,
  ...overrides,
});

const flowOf = (interactions: Interaction[]) => {
  const info: IntentInfo = { ...testInfo, apps: [], interactions };
  return toIntentFlow(info);
};

describe("the ADNA Gateway", () => {
  const onCall = [
    evidence("server_out", { resInfo: support, destination: "https://api.pay.test/refunds" }),
    evidence("server_in", { checks }),
  ];
  const run = (call: Evidence[], own: Evidence[] = []) =>
    flowOf([
      step("1.1", "a", "b"),
      step("1.2", "b", GATEWAY, call),
      step("1.3", GATEWAY, GATEWAY, own),
    ]);

  it("shows the app in front of it inside the call, and the checks on its own hop", () => {
    const flow = run(onCall);
    expect(flow.hops.map((hop) => hop.title)).toEqual([
      "a → b",
      "b → ADNA Gateway",
      "ADNA Gateway checks",
    ]);
    const [, call, own] = flow.hops;
    expect(call!.legs).toEqual([
      { from: "b", to: "Support MCP" },
      { from: "Support MCP", to: "ADNA Gateway" },
    ]);
    expect(call!.edges).toEqual([
      "b>tool:abc",
      `tool:abc>${GATEWAY}`,
      "tool:abc>host:api.pay.test",
    ]);
    expect(flow.edges).not.toHaveProperty([`b>${GATEWAY}`]);
    expect(ringedNodes(call!)).toEqual(["b", "tool:abc", GATEWAY]);
    expect(call!.checks).toMatchObject({ kind: "grade", summary: "GRADE passed" });

    expect(own!.legs).toBeUndefined();
    expect(own!.checks).toMatchObject({ kind: "gateway", summary: "CBAC failed" });
    expect(own!.checks!.items.map(({ name, result }) => [name, result])).toEqual([
      ["GRADE", "ok"],
      ["CBAC", "fail"],
      ["Safe listing", "skip"],
    ]);
    expect(own!.tags[0]!.text).toBe("Check failed");
    expect(cardStateOf(flow, GATEWAY, 3).check).toBe("fail");
    expect(flow.nodes[GATEWAY]).toMatchObject({ kind: "gateway", name: "ADNA Gateway" });
    expect(flow.nodes["tool:abc"]!.x).toBeLessThan(flow.nodes[GATEWAY]!.x);
    expect(flow.apps).toEqual(["Support MCP"]);
  });

  it("is the only card with its checks, not the app in front of it or the one it calls", () => {
    const flow = flowOf([step("1.1", "a", "b"), step("1.2", "b", GATEWAY, onCall)]);
    expect(cardStateOf(flow, GATEWAY, 2).check).toBe("fail");
    for (const node of ["tool:abc", "host:api.pay.test"]) {
      expect(cardStateOf(flow, node, 2).check).toBeUndefined();
      const start = startPlayback(flow, false);
      const opened = reducePlayback({ flow, isStill: true }, start, { type: "node", node });
      expect(opened).toMatchObject({ node, hop: 2, isOpen: true, host: null });
    }
  });

  it("finds the same on the evidence of the gateway's own envelope", () => {
    const flow = run([], [evidence("server_in", { resInfo: support, checks })]);
    expect(flow.hops[1]!.via).toBe("tool:abc");
    expect(flow.hops[2]!.checks!.items).toHaveLength(3);
    // The gateway as a destination is not an app.
    expect(Object.keys(flow.nodes)).toHaveLength(4);
  });

  it("keeps the checks on the call when the gateway signed no envelope", () => {
    const flow = flowOf([step("1", "b", GATEWAY, onCall)]);
    expect(flow.hops[0]!.checks!.items).toHaveLength(3);
    expect(flow.hops[0]!.host).toBe(GATEWAY);
  });

  it("draws the call straight to the gateway when the app isn't known", () => {
    const flow = run([]);
    expect(flow.hops[1]!.legs).toBeUndefined();
    expect(flow.hops[1]!.edges).toEqual([`b>${GATEWAY}`]);
    expect(flow.hops.every((hop) => hop.checks?.kind === "grade")).toBe(true);
  });

  it("keeps branches apart, and apps with the same name", () => {
    const call = (branch: number, keyHash: string) => [
      step(`${branch}.1`, "b", GATEWAY, [
        evidence("server_out", { resInfo: { name: "Same", keyHash } }),
      ]),
      step(`${branch}.2`, GATEWAY, GATEWAY, [
        evidence("server_in", { checks: [checks[branch - 1]!] }),
      ]),
    ];
    const flow = flowOf([...call(1, "one"), ...call(2, "two")]);
    expect(flow.hops.map((hop) => hop.via)).toEqual(["tool:one", "tool:two", undefined, undefined]);
    expect(flow.hops.map((hop) => hop.checks?.items[0]!.name)).toEqual([
      "GRADE",
      "GRADE",
      "GRADE",
      "CBAC",
    ]);
  });

  it("doesn't put cards on top of each other", () => {
    const flow = flowOf([
      step("1", "person", "a"),
      step("2", "a", "b"),
      step("3", "b", "c"),
      step("4", "c", GATEWAY, onCall),
    ]);
    const cards = Object.values(flow.nodes);
    for (const card of cards)
      for (const other of cards)
        if (card !== other && card.y === other.y)
          expect(Math.abs(card.x - other.x)).toBeGreaterThanOrEqual(292);
  });

  it("is found by its checks, whatever its DID and name are", () => {
    const flow = flowOf([step("1", "b", "new-did", onCall, { toName: "Renamed" })]);
    expect(flow.nodes["new-did"]).toMatchObject({ kind: "gateway", name: "ADNA Gateway" });
    expect(flow.hops[0]!.via).toBe("tool:abc");
  });

  it("is found by its name when there are no checks", () => {
    const flow = flowOf([step("1", "new-did", "b", [], { fromName: "adna-gateway" })]);
    expect(flow.nodes["new-did"]).toMatchObject({ kind: "gateway", name: "ADNA Gateway" });
  });

  it("isn't mistaken for another gateway", () => {
    const flow = flowOf([step("1", "b", "other", [evidence("server_in")], { toName: "Gateway" })]);
    expect(flow.hops[0]!.checks!.kind).toBe("grade");
    expect(flow.nodes["other"]).toMatchObject({ kind: "agent", name: "Gateway" });
  });
});
