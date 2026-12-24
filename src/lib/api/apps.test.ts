// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "s" }) }) }));

const app = {
  resourceID: "https://api.pay.example/",
  name: "",
  trustStatus: "Flagged",
  intentCount: 4,
  credentialCount: 2,
};
const used = (credentialID: string, authMethod: string) => ({
  credentialID,
  authMethod,
  intentCount: 3,
  status: "active",
});
const paged = (key: string, list: unknown[]) => ({
  [key]: list,
  page: 1,
  pageSize: 100,
  total: list.length,
  totalPages: 1,
});

const answers: Record<string, (query: URLSearchParams) => unknown> = {
  "/v1/resources-list": () => paged("resourcesList", [app]),
  "/v1/resource-info": (query) => ({
    ...app,
    credentials: {
      totalPages: 2,
      list: query.get("credentialsPage") === "1" ? [used("c1", "api_key")] : [used("c2", "custom")],
    },
  }),
  "/v1/credentials-list": () =>
    paged("credentialsList", [
      { credentialID: "c1", userCount: 2, agentCount: 1, lastUsedAt: "2026-12-20T10:00:00Z" },
    ]),
  "/v1/credential-info": (query) =>
    query.get("credentialID") === "c1" ? { agents: [{ did: "d1", name: "Bot" }] } : null,
};

const fetchMock = vi.fn(async (input: string | URL | Request) => {
  const { pathname, searchParams } = new URL(String(input));
  const data = answers[pathname]?.(searchParams);
  return data
    ? Response.json({ status: true, data, message: "" })
    : Response.json({ status: false, data: null, message: "not found" }, { status: 404 });
});

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("AGENTDNA_API_URL", "https://api.test/v1");
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("names an app without a name after its host", async () => {
  const { getApps } = await import("./apps");
  expect(await getApps()).toMatchObject({
    ok: true,
    data: [{ id: app.resourceID, name: "api.pay.example", trust: "Flagged", intentCount: 4 }],
  });
});

it("joins every page of credentials with what is known about them", async () => {
  const { getApp } = await import("./apps");
  expect(await getApp(app.resourceID)).toMatchObject({
    ok: true,
    data: {
      host: "api.pay.example",
      credentials: [
        {
          id: "c1",
          method: "API key",
          usage: { agents: 1, people: 2 },
          agents: [{ did: "d1", name: "Bot" }],
        },
        // Not in the credentials list, and its details can't be read.
        { id: "c2", method: "custom", usage: null, agents: null },
      ],
    },
  });
});
