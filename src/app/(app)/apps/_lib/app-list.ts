import type { AppListItem, AppTrust } from "@/lib/api/apps";

export type AppSort = { key: "name" | "credentials"; direction: 1 | -1 };

/** Most credentials first. `/apps` shows the first app of this order. */
export const defaultSort: AppSort = { key: "credentials", direction: 1 };

export const trustLabels: Record<AppTrust, string> = {
  Trusted: "Trusted",
  Unreviewed: "Not reviewed",
  Flagged: "Flagged",
};

/** Apps found by their name or address. */
export function listApps(apps: readonly AppListItem[], search: string, sort: AppSort) {
  const query = search.trim().toLowerCase();
  const byName = (a: AppListItem, b: AppListItem) =>
    a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  return apps
    .filter((app) => `${app.name} ${app.id}`.toLowerCase().includes(query))
    .toSorted(
      (a, b) =>
        (sort.key === "name" ? byName(a, b) : b.credentialCount - a.credentialCount) *
          sort.direction || byName(a, b),
    );
}
