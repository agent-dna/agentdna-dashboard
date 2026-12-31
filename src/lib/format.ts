const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "5 min ago", "18 h ago", "3 d ago". `now` is passed in so server and browser render the same text. */
export function formatTimeAgo(iso: string, now: number) {
  const elapsed = now - Date.parse(iso);
  if (elapsed < MINUTE) return "Just now";
  if (elapsed < HOUR) return `${Math.floor(elapsed / MINUTE)} min ago`;
  if (elapsed < DAY) return `${Math.floor(elapsed / HOUR)} h ago`;
  return `${Math.floor(elapsed / DAY)} d ago`;
}

/** "Dec 15", "11:26" and "11:26:04", in the given time zone (the viewer's own when left out). */
export function formatDateParts(iso: string, timeZone?: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).formatToParts(new Date(iso));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  const clock = `${get("hour")}:${get("minute")}`;
  return {
    date: `${get("month")} ${get("day")}`,
    clock,
    clockWithSeconds: `${clock}:${get("second")}`,
  };
}

/** Shortens long IDs: "bafybmid3d…ilycga". */
export function shortenId(id: string) {
  return id.length > 20 ? `${id.slice(0, 10)}…${id.slice(-6)}` : id;
}

/** "1,284" */
export const formatNumber = (value: number) => Math.round(value).toLocaleString("en-US");

/** "1 user", "20 users" */
export const formatCount = (value: number, one: string, many = `${one}s`) =>
  `${formatNumber(value)} ${value === 1 ? one : many}`;

/** `part` as a percentage of `whole`; 0 when there is nothing to divide by. */
export const percentOf = (part: number, whole: number) => (whole ? (part / whole) * 100 : 0);

/** "5 min ago", "3 h ago", "2 d ago", "1 mo ago" from a number of minutes. */
export function formatMinutesAgo(minutes: number) {
  if (minutes < 60) return `${Math.max(1, Math.round(minutes))} min ago`;
  if (minutes < 1440) return `${Math.round(minutes / 60)} h ago`;
  if (minutes < 43_200) return `${Math.round(minutes / 1440)} d ago`;
  return `${Math.round(minutes / 43_200)} mo ago`;
}

/** "Maya Singh" → "MS", "maya@example.com" → "M" */
export const initialsOf = (name: string) =>
  name
    .split("@")[0]!
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0]!.toUpperCase())
    .filter((_, index, all) => index === 0 || index === all.length - 1)
    .join("");

/** The API stores these for a person who has no DID yet. Several people share them. */
const placeholderDids = new Set(["none", "default-id"]);

/** The DID, or "" when it only stands in for a missing one. */
export const realDid = (did: string) => (placeholderDids.has(did) ? "" : did);
