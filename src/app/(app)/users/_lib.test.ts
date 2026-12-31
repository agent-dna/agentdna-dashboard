import { describe, expect, it } from "vitest";

import { formatDay, listText, shareText, userSummary } from "./_lib";

const base = {
  isRevoked: false,
  intents: 5,
  hasBeenActive: true,
  agents: [{ name: "Build Agent", calls: 3 }],
  apps: [{ name: "Slack" }, { name: "SAP ERP · finance" }, { name: "GitHub" }, { name: "Jira" }],
  when: "in the last 7 days",
};

describe("userSummary", () => {
  it("names the busiest agent and the top apps", () => {
    expect(userSummary(base)).toBe(
      "Uses Build Agent the most, and reaches GitHub, SAP ERP and Slack, plus 1 more app.",
    );
  });

  it("explains why there is nothing to show", () => {
    expect(userSummary({ ...base, intents: 0 })).toBe("Started no intents in the last 7 days.");
    expect(userSummary({ ...base, intents: 0, hasBeenActive: false })).toBe(
      "Has never started an intent.",
    );
    expect(userSummary({ ...base, isRevoked: true })).toMatch(/^Can’t use agents any more/);
  });
});

it("formats days, lists and shares", () => {
  expect(formatDay("2026-09-05T23:30:00.000Z")).toBe("5 Sep 2026");
  expect(listText(["A"])).toBe("A");
  expect(listText(["A", "B"])).toBe("A and B");
  expect(shareText(1, 1000)).toBe("<1%");
  expect(shareText(0, 0)).toBe("0%");
});
