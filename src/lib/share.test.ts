import { expect, it } from "vitest";

import { splitTicks, wholePercents } from "./share";

it("gives percentages that add up to 100", () => {
  expect(wholePercents([2892, 1157, 771])).toEqual([60, 24, 16]);
  expect(wholePercents([1, 1, 1])).toEqual([34, 33, 33]);
  expect(wholePercents([0, 0])).toEqual([0, 0]);
});

it("keeps a tick for every group that isn't empty", () => {
  expect(splitTicks([1, 0, 9999], 100)).toEqual([1, 0, 99]);
  expect(splitTicks([20, 67, 143, 212], 100).reduce((a, b) => a + b)).toBe(100);
});
