// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";

import { testInfo } from "@/lib/intent-page/test-info";

vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

const evidence = {
  source: "server_out",
  destination: "https://api.pay.test/",
  authMethod: "api_key",
  credentialID: "key-1",
  authStatus: "accepted",
  keyVersion: "v1",
  observedAt: "",
};

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("AGENTDNA_API_URL", "https://api.test/v1");
  vi.stubEnv("ADNA_GATEWAY_DID", "gateway");
});

it.each([
  [
    "as the API names them",
    {
      checks: [{ checkType: "cbac", status: "passed", message: "" }],
      resInfo: { name: "Support MCP", keyHash: "abc" },
    },
  ],
  [
    "as they are stored",
    {
      checks: [{ check_type: "cbac", status: "passed", message: "" }],
      resInfo: { name: "Support MCP", key_hash: "abc" },
    },
  ],
])("reads the gateway's evidence %s", async (_, fields) => {
  const interactions = testInfo.interactions.map((interaction, index) => ({
    ...interaction,
    threat: false,
    authEvidence: index === 1 ? [{ ...evidence, ...fields }] : [evidence],
  }));
  vi.stubGlobal("fetch", async () =>
    Response.json({ status: true, message: "", data: { ...testInfo, interactions } }),
  );
  const { getIntentPage } = await import("./intent-info");
  const result = await getIntentPage("Qm1");
  if (!result.ok) throw new Error(result.error);

  expect(result.data.hops[1]!.via).toBe("tool:abc");
  expect(result.data.hops[2]!.checks!.items).toMatchObject([{ name: "CBAC", result: "ok" }]);
});
