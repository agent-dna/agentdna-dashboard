import { expect, it } from "vitest";

import { formatDay, shareText } from "./_lib";

it("formats days and shares", () => {
  expect(formatDay("2026-09-05T23:30:00.000Z")).toBe("5 Sep 2026");
  expect(shareText(1, 1000)).toBe("<1%");
  expect(shareText(0, 0)).toBe("0%");
});
