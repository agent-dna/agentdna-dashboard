import { describe, expect, it } from "vitest";

import type { Evidence, IntentInfo, Interaction } from "@/lib/api/intent-info";

import { toIntentPage } from "./model";

const evidence = (source: string, overrides: Partial<Evidence> = {}): Evidence => ({
  source,
  destination: "127.0.0.1",
  authMethod: "none",
  credentialID: "",
  authStatus: "accepted",
  keyVersion: "v1",
  observedAt: "2026-12-01T06:00:02Z",
  checks: [],
  resInfo: { name: "", keyHash: "" },
  ...overrides,
});

const step = (
  place: string,
  second: number,
  [from, to]: [string, string],
  message: string,
  overrides: Partial<Interaction> = {},
): Interaction => ({
  interactionID: `Qm1-${place}`,
  from,
  fromName: from,
  to,
  toName: to,
  type: "response",
  threat: false,
  time: `2026-12-01T06:00:${String(second).padStart(2, "0")}Z`,
  message,
  signature: "sig",
  warnings: [],
  authEvidence: [],
  rawData: {},
  ...overrides,
});

const weakAuth = { code: 5104, title: "No auth or weak auth", severity: "Low" };

const info = (interactions: Interaction[], overrides: Partial<IntentInfo> = {}): IntentInfo => ({
  intentID: "Qm1",
  initiatorDID: "person",
  initiatorName: "Sam",
  status: "completed",
  reviewStatus: "Unreviewed",
  runtimeSeconds: 4,
  apps: [{ did: "gateway", name: "Gateway" }],
  resources: [],
  interactions,
  ...overrides,
});

const prompt = step("1", 0, ["person", "agent"], "Refund order 1", { type: "trigger" });

describe("toIntentPage", () => {
  it("explains a run that ends in an incident", () => {
    const page = toIntentPage(
      info([
        prompt,
        step(
          "2",
          1,
          ["agent", "gateway"],
          '{"method":"POST","path":"/pay/refunds?x=1","body":""}',
          {
            warnings: [weakAuth],
            authEvidence: [
              evidence("server_out", {
                destination: "https://api.pay.test/refunds",
                authMethod: "api_key",
                credentialID: "key-1",
              }),
              evidence("client_out"),
            ],
          },
        ),
        step("3", 2, ["gateway", "gateway"], '{"allowed":"POST /pay/refunds?x=1"}'),
        step("4", 3, ["agent", "gateway"], '{"method":"POST","path":"/chat"}', {
          authEvidence: [evidence("client_out", { authStatus: "rejected" })],
        }),
        step("5", 4, ["gateway", "gateway"], "Not what was asked", {
          threat: true,
          rawData: { status_code: 3101, hash: "abc", run_id: "run-1", parent_envelope: { big: 1 } },
        }),
      ]),
    );

    expect(page.hops.map(({ n, status, kind }) => [n, status, kind])).toEqual([
      [1, "ok", "full"],
      [2, "warning", "full"],
      [3, "ok", "check"],
      [4, "rejected", "full"],
      [5, "incident", "full"],
    ]);
    expect(page).toMatchObject({ result: "blocked", defHop: 5, prompt: "Refund order 1", T: 4 });
    expect(page.callout).toMatchObject({
      title: "Incident · Policy Deny Rule (Pattern) at hop 5",
      hop: 5,
    });
    expect(page.hops[0]!.desc).toBe("“Refund order 1”");
    expect(page.hops[2]!.text).toBe("Gateway allowed POST /pay/refunds");

    // Evidence reads in the order it happened, and an onward call reaches its own node.
    expect(page.hops[1]!.evidence.map((entry) => entry.short)).toEqual(["As sent", "Onward"]);
    expect(page.hops[1]!.edges).toEqual(["agent>gateway", "gateway>host:api.pay.test"]);
    expect(page.nodes["host:api.pay.test"]).toMatchObject({ name: "api.pay.test" });
    expect(page.keys).toHaveLength(1);

    expect(page.hops[4]).toMatchObject({ run: "run-1", hash: "abc" });
    expect(page.hops[4]!.raw).not.toContain("parent_envelope");
  });

  it("orders steps within the same second by their place in the run", () => {
    const ids = (...places: string[]) =>
      toIntentPage(info(places.map((place) => step(place, 0, ["agent", "gateway"], "x")))).hops.map(
        (hop) => hop.id,
      );
    expect(ids("10", "9", "2")).toEqual(["Qm1-2", "Qm1-9", "Qm1-10"]);
    expect(ids("2.2", "1.1", "1.2", "2.1")).toEqual(["Qm1-1.1", "Qm1-2.1", "Qm1-1.2", "Qm1-2.2"]);
  });

  it("says only what is known when there is little data", () => {
    const page = toIntentPage(info([prompt], { apps: [], initiatorName: "" }));
    expect(page).toMatchObject({ result: "successful", callout: null, trust: "None", T: 1 });
    expect(page.owner).toBe("person");
    expect(toIntentPage(info([])).hops).toEqual([]);
  });

  it("reports resources that nobody has trusted yet", () => {
    const resource = (resourceID: string, trustStatus: string) => ({
      resourceID,
      name: resourceID,
      trustStatus,
      urls: [],
    });
    const trust = (...resources: IntentInfo["resources"]) =>
      toIntentPage(info([prompt], { resources })).trust;
    expect(trust(resource("a", "Trusted"))).toBe("Trusted");
    expect(trust(resource("a", "Trusted"), resource("b", "Unreviewed"))).toBe("1 of 2 trusted");
  });

  it("gives every line a place on the stage, however many participants there are", () => {
    const many = Array.from({ length: 30 }, (_, index) =>
      step(String(index + 2), 1, [`agent-${index}`, "gateway"], "x", {
        authEvidence: [evidence("server_out", { destination: `https://host-${index}.test/` })],
      }),
    );
    const page = toIntentPage(info([prompt, ...many]));
    expect(Object.values(page.nodes).some((node) => / more$/.test(node.name))).toBe(true);
    for (const hop of page.hops) {
      expect(hop.edges.length).toBeGreaterThan(0);
      for (const key of hop.on) expect(page.nodes).toHaveProperty([key]);
    }
    for (const node of Object.values(page.nodes)) {
      expect(node.x).toBeGreaterThanOrEqual(440);
      expect(node.x + node.w).toBeLessThanOrEqual(1120);
    }
  });
});
