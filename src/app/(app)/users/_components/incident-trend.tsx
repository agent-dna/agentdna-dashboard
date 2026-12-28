"use client";

import { useState } from "react";

import { TrendPlot } from "@/components/report/trend-plot";
import { trendScale } from "@/components/report/trend-scale";
import { type RiskKey, riskKeys, risks } from "@/config/checks";
import type { UserDetail } from "@/lib/api/users";
import { formatNumber } from "@/lib/format";
import { rangeLabels } from "@/lib/ranges";
import type { RangeKey } from "@/lib/routes";
import { cn } from "@/lib/utils";

/** Medium and low share a grey: low is the dotted one. */
const colors: Record<RiskKey, string> = { C: "#B42318", H: "#2B2D33", M: "#B9BBC2", L: "#B9BBC2" };

const Swatch = ({ risk }: { risk: RiskKey }) => (
  <i className={`usr-sw ${risk}`} style={{ "--c": colors[risk] }} />
);

/** The user's incidents over the range, one line per severity. Pointing at a number brings out its line. */
export function IncidentTrend({ detail, range }: { detail: UserDetail; range: RangeKey }) {
  const { user, bySeverity, trend } = detail;
  const { current } = rangeLabels[range];
  const [hovered, setHovered] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);

  return (
    <section className="ag-box usr-tr" aria-label="Incidents over time">
      <div className="bh">
        <b>Incidents</b>
        <span className="faint">{current.replace("in the ", "")}</span>
      </div>
      {user.incidents ? (
        <>
          <div className="usr-ks" onPointerLeave={() => setHovered(null)}>
            {riskKeys.map((risk, index) => (
              <button
                key={risk}
                type="button"
                className={cn("usr-sk", pinned === index && "on")}
                aria-pressed={pinned === index}
                title="Show only this line (click to keep it)"
                onPointerEnter={() => setHovered(index)}
                onClick={() => setPinned(pinned === index ? null : index)}
              >
                <span>
                  <Swatch risk={risk} />
                  {risks[risk]}
                </span>
                <b>{formatNumber(bySeverity[risk])}</b>
              </button>
            ))}
          </div>
          <TrendPlot
            label={`${user.name}’s incidents ${current}, by severity: ${riskKeys
              .map((risk) => `${risks[risk]} ${formatNumber(bySeverity[risk])}`)
              .join(", ")}`}
            lines={riskKeys.map((risk) => ({
              label: risks[risk],
              color: colors[risk],
              swatch: <Swatch risk={risk} />,
              values: trend.map((slot) => slot.bySeverity[risk]),
            }))}
            axis={trend.map((slot) => slot.axis)}
            axisGaps={4}
            scale={trendScale(
              Math.max(...trend.flatMap((slot) => riskKeys.map((risk) => slot.bySeverity[risk]))),
            )}
            focus={hovered ?? pinned}
            readout={(index) => (
              <>
                <b>{trend[index]?.label}</b>
                {riskKeys.map((risk) => (
                  <span key={risk}>
                    <em>
                      <Swatch risk={risk} />
                      {risks[risk]}
                    </em>
                    <b>{formatNumber(trend[index]?.bySeverity[risk] ?? 0)}</b>
                  </span>
                ))}
              </>
            )}
          />
        </>
      ) : (
        <p className="usr-none">No incidents {current}.</p>
      )}
    </section>
  );
}
