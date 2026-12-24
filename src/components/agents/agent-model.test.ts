import { expect, it } from "vitest";

import { formatDaysAgo, shareOut } from "./agent-model";

const NOW = Date.UTC(2026, 11, 10, 9, 42);

it("shares out whole numbers that add up", () => {
  expect(shareOut([1, 1, 1], 100)).toEqual([34, 33, 33]);
  expect(shareOut([1, 999, 0], 60, true)).toEqual([1, 59, 0]);
  expect(shareOut([0, 0], 0)).toEqual([0, 0]);
});

it("tells how long ago a policy was uploaded", () => {
  const ago = (days: number) => formatDaysAgo(new Date(NOW - days * 86_400_000).toISOString(), NOW);
  expect([ago(0), ago(1), ago(18), ago(45), ago(236)]).toEqual([
    "today",
    "yesterday",
    "18 days ago",
    "1 month ago",
    "8 months ago",
  ]);
});
