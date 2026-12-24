import { shortAppName } from "@/components/ui/app-logo";
import { percentOf } from "@/lib/format";

/** `part` of `whole` as text: "42%", or "<1%" for a few. */
export function shareText(part: number, whole: number) {
  const share = percentOf(part, whole);
  return share && share < 1 ? "<1%" : `${Math.round(share)}%`;
}

/** "A", "A and B", "A, B and C" */
export function listText(items: readonly string[]) {
  return items.length > 1
    ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`
    : (items[0] ?? "");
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

type SummaryInput = {
  isRevoked: boolean;
  intents: number;
  hasBeenActive: boolean;
  /** Most used first. */
  agents: readonly { name: string; calls: number }[];
  apps: readonly { name: string }[];
  /** "last 30 days" */
  period: string;
};

/** How many apps the header names before "Other". */
export const TOP_APPS = 3;

/** The one-line summary at the top of a user's page. */
export function userSummary({
  isRevoked,
  intents,
  hasBeenActive,
  agents,
  apps,
  period,
}: SummaryInput) {
  if (isRevoked) return "Can’t use agents any more. What they did before stays on this page.";
  if (!intents)
    return hasBeenActive ? `Started no intents in the ${period}.` : "Has never started an intent.";
  const [agent] = agents.filter(({ calls }) => calls > 0);
  const most = agent && `Uses ${agent.name} the most`;
  if (!apps.length) return most ? `${most}.` : "Reached no apps in this period.";
  const top = [...new Set(apps.slice(0, TOP_APPS).map((app) => shortAppName(app.name)))].sort(
    (a, b) => a.localeCompare(b),
  );
  const more = Math.max(0, apps.length - TOP_APPS);
  const rest = more ? `, plus ${more} more ${more === 1 ? "app" : "apps"}` : "";
  const reached = `${listText(top)}${rest}.`;
  return most ? `${most}, and reaches ${reached}` : `Reaches ${reached}`;
}

/** The three most common errors, then the others together. */
export function topErrors(errors: readonly { name: string; count: number }[]) {
  const sorted = errors.filter((error) => error.count > 0).toSorted((a, b) => b.count - a.count);
  const other = sorted.slice(3).reduce((sum, error) => sum + error.count, 0);
  return { top: sorted.slice(0, 3), other };
}
