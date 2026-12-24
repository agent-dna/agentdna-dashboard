"use client";

import type { HomeReport } from "@/lib/api/home";
import { type Period, periodLabel, rangeLabels } from "@/lib/ranges";

import { EntityCard } from "./entity-card";
import { IncidentsPanel } from "./incidents-panel";
import { IntentsPanel } from "./intents-panel";
import { RiskSignals } from "./risk-signals";

export function HomeView({ report, period }: { report: HomeReport; period: Period }) {
  const label = periodLabel(period);
  const previous = "range" in period ? rangeLabels[period.range].previous : "the days before";

  return (
    <>
      <section className="card intents" aria-label="Intents">
        <IntentsPanel intents={report.intents} critical={report.critical} label={label} />
        <IncidentsPanel report={report} label={label} />
      </section>
      <div className="lower">
        <EntityCard kind="agents" counts={report.agents} label={label} />
        <EntityCard kind="apps" counts={report.apps} label={label} />
        <RiskSignals report={report} label={label} previous={previous} />
      </div>
    </>
  );
}
