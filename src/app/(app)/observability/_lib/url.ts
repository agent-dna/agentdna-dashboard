import type { Period } from "@/lib/routes";

/** The page with this date range, and this agent (a DID) picked. */
export const observabilityHref = (range: Period, agent?: string) =>
  `/observability?${new URLSearchParams({ ...range, ...(agent && { agent }) }).toString()}` as const;
