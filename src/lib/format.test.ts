import { expect, it } from "vitest";

import { formatDateParts, formatTimeAgo, shortenId, formatMinutesAgo } from "./format";

it("formats elapsed time in the largest whole unit", () => {
  const now = Date.parse("2026-12-16T12:00:00Z");
  expect(formatTimeAgo("2026-12-16T11:59:30Z", now)).toBe("Just now");
  expect(formatTimeAgo("2026-12-16T11:01:00Z", now)).toBe("59 min ago");
  expect(formatTimeAgo("2026-12-15T12:00:01Z", now)).toBe("23 h ago");
  expect(formatTimeAgo("2026-12-13T11:00:00Z", now)).toBe("3 d ago");
});

it("formats dates in the given time zone, with midnight as 00", () => {
  expect(formatDateParts("2026-12-15T18:31:04Z", "Asia/Kolkata")).toEqual({
    date: "Dec 16",
    clock: "00:01",
    clockWithSeconds: "00:01:04",
  });
});

it("shortens long IDs only", () => {
  expect(shortenId("bafybmid3d6ugqxu2ct5mlro4rnm")).toBe("bafybmid3d…ro4rnm");
  expect(shortenId("int_1")).toBe("int_1");
});

it("formats minutes ago", () => {
  expect([0.2, 59, 60, 1439, 1440, 43_199, 86_400].map(formatMinutesAgo)).toEqual([
    "1 min ago",
    "59 min ago",
    "1 h ago",
    "24 h ago",
    "1 d ago",
    "30 d ago",
    "2 mo ago",
  ]);
});
