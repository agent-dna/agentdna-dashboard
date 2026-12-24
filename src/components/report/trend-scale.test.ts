import { expect, it } from "vitest";

import { shortNumber, trendScale } from "./trend-scale";

it("picks a round axis just above the highest point", () => {
  expect(trendScale(1880)).toEqual({ max: 2000, steps: 4 });
  expect(trendScale(22)).toEqual({ max: 24, steps: 3 });
  expect(trendScale(0)).toEqual({ max: 3, steps: 3 });
  for (const top of [1, 7, 99, 101, 799, 4001, 123_456]) {
    const { max } = trendScale(top);
    expect(max).toBeGreaterThanOrEqual(top);
  }
});

it("shortens big numbers", () => {
  expect([950, 12_400, 1_163_847, 20_000_000].map(shortNumber)).toEqual([
    "950",
    "12k",
    "1.16M",
    "20M",
  ]);
});
