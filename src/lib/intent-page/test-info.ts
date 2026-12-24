import type { IntentInfo, Interaction } from "@/lib/api/intent-info";

const names: Record<string, string> = { person: "Sam", agent: "Pay Agent", gateway: "Gateway" };

const step = (
  n: number,
  from: string,
  to: string,
  message: string,
  overrides: Partial<Interaction> = {},
): Interaction => ({
  interactionID: `Qm1-${n}`,
  from,
  fromName: names[from] ?? from,
  to,
  toName: names[to] ?? to,
  type: n === 1 ? "trigger" : "response",
  threat: false,
  time: `2026-12-01T06:00:0${n}Z`,
  message,
  signature: "sig",
  warnings: [],
  authEvidence: [],
  rawData: {},
  ...overrides,
});

/** An API answer for tests: a person asks an agent, whose call the gateway stops at hop 3. */
export const testInfo: IntentInfo = {
  intentID: "Qm1",
  initiatorDID: "person",
  initiatorName: "Sam",
  status: "completed",
  reviewStatus: "Unreviewed",
  runtimeSeconds: 3,
  apps: [{ did: "gateway", name: "Gateway" }],
  resources: [],
  interactions: [
    step(1, "person", "agent", "Refund order 1"),
    step(2, "agent", "gateway", '{"method":"POST","path":"/chat"}', {
      authEvidence: [
        {
          source: "client_out",
          destination: "gateway",
          authMethod: "api_key",
          credentialID: "key-1",
          authStatus: "rejected",
          keyVersion: "v1",
          observedAt: "2026-12-01T06:00:02Z",
          checks: [],
          resInfo: { name: "", keyHash: "" },
        },
      ],
    }),
    step(3, "gateway", "gateway", "Not what was asked", {
      threat: true,
      rawData: { status_code: 3101, hash: "abc", run_id: "run-1" },
    }),
    step(4, "agent", "person", "I could not finish"),
  ],
};
