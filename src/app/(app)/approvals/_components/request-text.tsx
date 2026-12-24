"use client";

import { Badge } from "@/components/ix/badge";
import { Icon } from "@/components/ui/icon";
import type { ApprovalStatus } from "@/lib/api/approvals";
import { formatDateParts, formatMinutesAgo } from "@/lib/format";
import { useHydrated } from "@/lib/use-hydrated";

const statuses = {
  pending: { label: "Pending", tone: "warning" },
  approved: { label: "Approved", tone: "successful" },
  rejected: { label: "Rejected", tone: "blocked" },
} as const;

export const requestTypes = {
  deploy_agent: "New agent",
  agent_access: "Access to an agent",
} as const;

export const formatAgo = (minutes: number) =>
  minutes < 1 ? "Just now" : formatMinutesAgo(minutes);

export const isLate = (request: { status: ApprovalStatus; requestedMinutesAgo: number }) =>
  request.status === "pending" && request.requestedMinutesAgo > 1440;

export function StatusBadge({ status }: { status: ApprovalStatus }) {
  return <Badge tone={statuses[status].tone}>{statuses[status].label}</Badge>;
}

/** "10 Dec, 14:32", or "5 Sep 2025" for another year. UTC until the browser's time zone is known. */
export function RequestDate({ minutesAgo, now }: { minutesAgo: number; now: number }) {
  const timeZone = useHydrated() ? undefined : "UTC";
  const iso = new Date(now - minutesAgo * 60_000).toISOString();
  const yearOf = (time: string) =>
    new Date(time).toLocaleDateString("en-US", { year: "numeric", timeZone });
  const { date, clock } = formatDateParts(iso, timeZone);
  const [month, day] = date.split(" ");
  const year = yearOf(iso);
  return year === yearOf(new Date(now).toISOString())
    ? `${day} ${month}, ${clock}`
    : `${day} ${month} ${year}`;
}

export function NoRestrictions({ label }: { label: string }) {
  return (
    <span className="apv-no">
      <Icon name="alert" />
      {label}
    </span>
  );
}
