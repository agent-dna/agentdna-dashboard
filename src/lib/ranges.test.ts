import { expect, it } from "vitest";

import { parsePeriod, periodLabels, periodName, periodProblem, periodSchema } from "./ranges";

it("reads a preset or a range of days from the URL, else the default", () => {
  expect(parsePeriod({})).toEqual({ range: "all" });
  expect(parsePeriod({ range: "7d" })).toEqual({ range: "7d" });
  expect(parsePeriod({ from: "2026-11-12", to: "2026-11-26" })).toEqual({
    from: "2026-11-12",
    to: "2026-11-26",
  });
  expect(parsePeriod({ range: "1y" })).toEqual({ range: "all" });
  expect(parsePeriod({ from: "2026-11-26", to: "2026-11-12" })).toEqual({ range: "all" });
  expect(parsePeriod({ from: "2026-02-31", to: "2026-03-01" })).toEqual({ range: "all" });
});

it("says why a range of days can't be used", () => {
  expect(periodProblem("", "2026-11-12")).toMatch(/both/);
  expect(periodProblem("2026-11-13", "2026-11-12")).toMatch(/before/);
  expect(periodProblem("2026-01-01", "2026-04-01")).toMatch(/90 days/);
  expect(periodProblem("2026-01-01", "2026-03-31")).toBeUndefined();
});

it("names a period", () => {
  expect(periodLabels({ range: "all" })).toEqual({ current: "all time", previous: null });
  const days = { from: "2026-11-01", to: "2026-11-26" } as const;
  expect(periodLabels(days).current).toBe("from 1 Nov – 26 Nov");
  expect([{ range: "7d" } as const, days].map(periodName)).toEqual([
    "last 7 days",
    "1 Nov – 26 Nov",
  ]);
});

it("only takes usable periods from the browser", () => {
  expect(periodSchema.safeParse({ range: "all" }).success).toBe(true);
  expect(periodSchema.safeParse({ from: "2026-11-12", to: "2026-11-26" }).success).toBe(true);
  expect(periodSchema.safeParse({ from: "2026-11-26", to: "2026-11-12" }).success).toBe(false);
  expect(periodSchema.safeParse({ range: "1y" }).success).toBe(false);
});
