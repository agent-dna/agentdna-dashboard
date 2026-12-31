import { describe, expect, it } from "vitest";

import type { Intent } from "@/lib/api/intents";

import { groupIntents, mainCodeOf, resultOf } from "./_lib";

const intent = (change: Partial<Intent>): Intent => ({
  intentID: "Qm1",
  titleFull: "Pay a test payee",
  status: "completed",
  threatCount: 0,
  threatDetected: false,
  warnings: [],
  apps: [],
  agentsCount: 1,
  interactionsCount: 3,
  initiatorDID: "did-person",
  initiatorName: "Test Person",
  startedAt: "2026-12-15T11:20:00Z",
  lastInteractionAt: "2026-12-15T11:26:04Z",
  ...change,
});

const low = { code: 5104, title: "No auth or weak auth", severity: "Low" };
const high = { code: 5107, title: "Stale key", severity: "High" };

const blocked = intent({ intentID: "blocked", threatDetected: true, warnings: [low, high] });
const warned = intent({ intentID: "warned", warnings: [low] });
const clean = intent({ intentID: "clean" });

describe("intents", () => {
  it("ranks a threat above a warning", () => {
    expect([blocked, warned, clean].map(resultOf)).toEqual(["blocked", "warning", "successful"]);
  });

  it("shows the most severe code", () => {
    expect(mainCodeOf(blocked)).toMatchObject({ code: 5107, level: "h" });
    expect(mainCodeOf(clean)).toBeUndefined();
  });

  it("groups in the design's order and leaves out empty groups", () => {
    const summary = groupIntents([clean, warned, blocked], "severity").map((group) => [
      "label" in group ? group.label : undefined,
      group.rows.map((row) => row.intentID),
    ]);
    expect(summary).toEqual([
      ["High", ["blocked"]],
      ["Low", ["warned"]],
      ["No code", ["clean"]],
    ]);
  });
});
