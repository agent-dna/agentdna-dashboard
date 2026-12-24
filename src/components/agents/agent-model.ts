import { formatNumber } from "@/lib/format";

const DAY = 24 * 60 * 60_000;

export const shortHash = (hash: string) => `${hash.slice(0, 10)}…${hash.slice(-6)}`;

const daysSince = (iso: string, now: number) =>
  Math.max(0, Math.round((now - Date.parse(iso)) / DAY));

/** "today", "18 days ago", "8 months ago" */
export function formatDaysAgo(iso: string, now: number) {
  const days = daysSince(iso, now);
  if (days < 1) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  if (days < 60) return "1 month ago";
  return `${Math.round(days / 30)} months ago`;
}

// Dates are shown in UTC, so the server and the browser render the same text.
const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const formatMonth = (time: number | string) => months[new Date(time).getUTCMonth()] ?? "";
/** "18 Apr" */
const formatDay = (time: number | string) => `${new Date(time).getUTCDate()} ${formatMonth(time)}`;
/** "18 Apr 2026" */
export const formatDayYear = (time: number | string) =>
  `${formatDay(time)} ${new Date(time).getUTCFullYear()}`;
/** "4/18/2026, 2:20:25 AM" */
export const formatStamp = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { timeZone: "UTC" });

/**
 * Splits `total` over the parts in whole numbers that add up to it. With `keepSmall`, a part that isn't
 * zero gets at least 1.
 */
export function shareOut(parts: readonly number[], total: number, keepSmall = false) {
  const sum = parts.reduce((a, b) => a + b, 0) || 1;
  const exact = parts.map((part) => (part / sum) * total);
  const shares = exact.map((value) =>
    keepSmall && value > 0 ? Math.max(1, Math.floor(value)) : Math.floor(value),
  );
  let left = total - shares.reduce((a, b) => a + b, 0);
  const byRemainder = exact
    .map((value, index) => ({ index, rest: value - Math.floor(value) }))
    .sort((a, b) => b.rest - a.rest);
  for (const { index } of byRemainder) {
    if (left <= 0) break;
    shares[index] = (shares[index] ?? 0) + 1;
    left--;
  }
  while (left < 0) {
    const largest = shares.indexOf(Math.max(...shares));
    shares[largest] = (shares[largest] ?? 0) - 1;
    left++;
  }
  return shares;
}

/** "↑ 38", "↓ 3%", "No change" */
export function formatMove(change: number, unit = "") {
  if (change === 0) return "No change";
  return `${change > 0 ? "↑" : "↓"} ${formatNumber(Math.abs(change))}${unit}`;
}
