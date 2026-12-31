import type { ReactNode } from "react";

import { type CheckKey, checkOrOther, type RiskKey } from "@/config/checks";
import { cn } from "@/lib/utils";

/** Row of number cards at the top of a screen. */
export function Report({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="fr" role="group" aria-label={label}>
      {children}
    </div>
  );
}

export type ReportCardProps = {
  label: string;
  value: string;
  unit: string;
  /** Change since the previous period, on the right of the label. */
  trend?: ReactNode;
  /** Small facts under the number: one `<ReportFact>` each. */
  children?: ReactNode;
};

/** One big number with its unit and a line of facts. */
export function ReportCard({ label, value, unit, trend, children }: ReportCardProps) {
  return (
    <section className="fr-m">
      <p>
        <span>{label}</span>
        {trend}
      </p>
      <div>
        <b>{value}</b>
        <span>{unit}</span>
      </div>
      <p className="sb">{children}</p>
    </section>
  );
}

export function ReportFact({ children }: { children: ReactNode }) {
  return <span>{children}</span>;
}

/**
 * "↑ 2% vs previous 30 days". A rise is red and a fall green: use it for numbers that should go down.
 * Nothing without a `period` to compare with, i.e. for all time.
 */
export function Trend({
  current,
  previous,
  period,
}: {
  current: number;
  previous: number;
  period: string | null;
}) {
  if (period === null) return null;
  const change = previous ? Math.round((current / previous - 1) * 100) : 0;
  return (
    <em className={cn(change > 0 && "red", change < 0 && "acc-ok") || undefined}>
      {change === 0 ? "No change" : `${change > 0 ? "↑" : "↓"} ${Math.abs(change)}%`}{" "}
      <i>vs {period}</i>
    </em>
  );
}

export function CheckSwatch({ check }: { check: CheckKey | null }) {
  return <s className="tb-sw" style={{ background: checkOrOther(check).color }} />;
}

export function RiskSquare({ risk }: { risk: RiskKey }) {
  return <i className={`fs-sq ${risk}`} />;
}
