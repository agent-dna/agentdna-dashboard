"use client";

import { useState } from "react";

import { TrendPlot } from "@/components/report/trend-plot";
import { trendScale } from "@/components/report/trend-scale";
import { checkOrOther } from "@/config/checks";
import type { HomeReport } from "@/lib/api/home";
import { formatNumber, percentOf } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Incidents by the check that raised them, as lines on one axis. Pointing at a number brings out its line. */
export function RiskSignals({
  report,
  label,
  previous,
}: {
  report: HomeReport;
  label: string;
  /** What the numbers are compared with. `null`: nothing. */
  previous: string | null;
}) {
  const { signals, axis, pointLabels } = report;
  const [hovered, setHovered] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);

  return (
    <section className="card metric mtrend" aria-label="Risk signals">
      <div className="head">
        <span className="card-title">Risk signals</span>
        <span className="ml-rng">
          {label}
          {previous ? ` · change vs ${previous}` : null}
        </span>
      </div>
      <div className="ml-keys" onPointerLeave={() => setHovered(null)}>
        {signals.map((signal, index) => {
          const { label: name, color } = checkOrOther(signal.check);
          return (
            <button
              key={name}
              type="button"
              className={cn("ml-k", pinned === index && "on")}
              aria-pressed={pinned === index}
              title="Show this line (click to keep it)"
              onPointerEnter={() => setHovered(index)}
              onClick={() => setPinned(pinned === index ? null : index)}
            >
              <span className="ml-h">
                <span className="ml-n">
                  <i style={{ background: color }} />
                  {name}
                </span>
              </span>
              <span className="ml-v">
                <b>{formatNumber(signal.value)}</b>
                <span>{signal.value === 1 ? "incident" : "incidents"}</span>
                {previous === null || signal.previous === null ? null : (
                  <Change value={signal.value} before={signal.previous} comparedWith={previous} />
                )}
              </span>
            </button>
          );
        })}
      </div>
      <TrendPlot
        label={`Risk signals ${label}: ${signals.map((s) => `${checkOrOther(s.check).label} ${formatNumber(s.value)}`).join(", ")}`}
        lines={signals.map((signal) => ({
          label: checkOrOther(signal.check).label,
          color: checkOrOther(signal.check).color,
          values: signal.points,
        }))}
        axis={axis}
        axisGaps={4}
        scale={trendScale(Math.max(...signals.flatMap(({ points }) => points)))}
        focus={hovered ?? pinned}
        readout={(index) => (
          <>
            <b>{pointLabels[index]}</b>
            {signals.map((signal) => (
              <span key={signal.check}>
                <em>
                  <i className="ml-sw" style={{ background: checkOrOther(signal.check).color }} />
                  {checkOrOther(signal.check).label}
                </em>
                <b>{formatNumber(signal.points[index] ?? 0)}</b>
              </span>
            ))}
          </>
        )}
      />
    </section>
  );
}

function Change({
  value,
  before,
  comparedWith,
}: {
  value: number;
  before: number;
  comparedWith: string;
}) {
  const change = value - before;
  const percent = Math.abs(percentOf(change, before));
  return (
    <span
      className={cn("ml-d", change > 0 && "up", change < 0 && "down")}
      title={`vs ${comparedWith}`}
    >
      {change ? `${change > 0 ? "+" : "−"}${formatNumber(Math.abs(change))}` : "No change"}
      {change && before ? ` · ${percent.toFixed(1)}%` : null}
    </span>
  );
}
