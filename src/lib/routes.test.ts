// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  appHref,
  agentHref,
  agentsHref,
  askHref,
  homeHref,
  intentHref,
  intentsHref,
  parseIntentOrigin,
  withPeriod,
} from "./routes";

describe("homeHref", () => {
  it("is / without a range", () => {
    expect(homeHref()).toBe("/");
    expect(homeHref({ range: "all" })).toBe("/");
  });

  it("adds a preset range", () => {
    expect(homeHref({ range: "7d" })).toBe("/?range=7d");
  });

  it("adds a custom range as from and to", () => {
    expect(homeHref({ from: "2026-11-12", to: "2026-11-26" })).toBe(
      "/?from=2026-11-12&to=2026-11-26",
    );
  });

  it("adds the Agents card mode for the saved view", () => {
    expect(homeHref({ agents: "incidents" })).toBe("/?agents=incidents");
    expect(homeHref({ range: "30d", agents: "incidents" })).toBe("/?range=30d&agents=incidents");
  });
});

describe("intentsHref", () => {
  it("is /intents without params", () => {
    expect(intentsHref()).toBe("/intents");
  });

  it("adds the filter", () => {
    expect(intentsHref({ filter: "threats" })).toBe("/intents?filter=threats");
  });
});

describe("intentHref", () => {
  it("puts the id in the path", () => {
    expect(intentHref("int_8c41d2")).toBe("/intents/int_8c41d2");
  });

  it("encodes characters that would break the path", () => {
    expect(intentHref("a/b c")).toBe("/intents/a%2Fb%20c");
  });
});

describe("agentsHref", () => {
  it("is /agents without params", () => {
    expect(agentsHref()).toBe("/agents");
  });

  it("writes every param in a fixed order, flags as 1, teams repeated", () => {
    expect(
      agentsHref({
        view: "cards",
        noowner: true,
        inc: true,
        team: ["Finance", "IT Ops"],
        sort: "incidents",
        q: "agent 7f",
        range: { range: "24h" },
      }),
    ).toBe(
      "/agents?range=24h&q=agent+7f&sort=incidents&team=Finance&team=IT+Ops&inc=1&noowner=1&view=cards",
    );
  });

  it("leaves out false flags, empty search and no teams", () => {
    expect(agentsHref({ q: "", inc: false, noowner: false, team: [] })).toBe("/agents");
  });
});

describe("agentHref", () => {
  it("puts the id in the path and keeps the list query", () => {
    expect(agentHref("code-assist-agent")).toBe("/agents/code-assist-agent");
    expect(agentHref("agent-7f3a", { range: { range: "7d" }, sort: "name" })).toBe(
      "/agents/agent-7f3a?range=7d&sort=name",
    );
  });
});

describe("askHref", () => {
  it("is /ask, with an optional question", () => {
    expect(askHref()).toBe("/ask");
    expect(askHref({ q: "Who owns agent-7f3a?" })).toBe("/ask?q=Who+owns+agent-7f3a%3F");
  });
});

it("escapes names in a path", () => {
  expect(appHref("SAP ERP · finance")).toBe("/apps/SAP%20ERP%20%C2%B7%20finance");
});

describe("parseIntentOrigin", () => {
  it("reads the page an intent was opened from", () => {
    expect(intentHref("a", "/users/did%3A1?range=7d")).toBe(
      "/intents/a?from=%2Fusers%2Fdid%253A1%3Frange%3D7d",
    );
    expect(parseIntentOrigin("/users/did%3A1?range=7d")).toEqual({
      href: "/users/did%3A1?range=7d",
      section: { label: "Users", href: "/users" },
      id: "did:1",
    });
    expect(parseIntentOrigin("/incidents")).toMatchObject({ href: "/incidents" });
  });

  it.each([
    undefined,
    ["/users", "/users"],
    "https://evil.test",
    "//evil.test",
    "/users/../../evil",
    "/users\\evil",
    "/login",
    "/users/%",
  ])("ignores %j", (from) => {
    expect(parseIntentOrigin(from)).toBeUndefined();
  });
});

it("changes the date range and keeps the rest of the URL", () => {
  const days = { from: "2026-12-01", to: "2026-12-05" } as const;
  expect(withPeriod({ path: "/agents", search: "?range=7d&inc=1" }, days)).toBe(
    "/agents?inc=1&from=2026-12-01&to=2026-12-05",
  );
  expect(withPeriod({ path: "/users/a", search: "?from=x&to=y" }, { range: "all" })).toBe(
    "/users/a",
  );
  expect(withPeriod({ path: "/", search: "?range=7d" }, { range: "all" })).toBe("/");
});
