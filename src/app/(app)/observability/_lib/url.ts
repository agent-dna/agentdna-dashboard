import type { RangeKey } from "@/lib/routes";

/** The page with this range, and this agent (a DID) picked. */
export const observabilityHref = (range: RangeKey, agent?: string) =>
  `/observability?range=${range}${agent ? `&agent=${encodeURIComponent(agent)}` : ""}` as const;
