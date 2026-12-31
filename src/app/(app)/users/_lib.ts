import { percentOf } from "@/lib/format";

/** `part` of `whole` as text: "42%", or "<1%" for a few. */
export function shareText(part: number, whole: number) {
  const share = percentOf(part, whole);
  return share && share < 1 ? "<1%" : `${Math.round(share)}%`;
}

const dayFormat = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** "19 Feb 2026" */
export function formatDay(iso: string) {
  const parts = dayFormat.formatToParts(new Date(iso));
  return (["day", "month", "year"] as const)
    .map((type) => parts.find((part) => part.type === type)?.value)
    .join(" ");
}

/** How many apps the header names before "Other". */
export const TOP_APPS = 3;
