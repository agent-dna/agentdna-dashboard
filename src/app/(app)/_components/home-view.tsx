"use client";

import type { HomeReport } from "@/lib/api/home";
import { agentRangeLabels, isAllTime, type Period, periodLabel } from "@/lib/ranges";

import { EntityCard } from "./entity-card";
import { IncidentsPanel } from "./incidents-panel";
import { IntentsPanel } from "./intents-panel";
import { RiskSignals } from "./risk-signals";

export function HomeView({ report, period }: { report: HomeReport; period: Period }) {
  const label = periodLabel(period);
  const previous = "range" in period ? agentRangeLabels[period.range].previous : "the days before";
  /** After "ran an intent". */
  const when = isAllTime(period) ? "so far" : label;

  return (
    <>
      <section className="card intents" aria-label="Intents">
        <IntentsPanel intents={report.intents} critical={report.critical} label={label} />
        <IncidentsPanel report={report} label={label} />
      </section>
      <div className="lower">
        <EntityCard kind="agents" counts={report.agents} label={when} />
        <EntityCard kind="apps" counts={report.apps} label={when} />
        <RiskSignals report={report} label={label} previous={previous} />
      </div>
    </>
  );
}
