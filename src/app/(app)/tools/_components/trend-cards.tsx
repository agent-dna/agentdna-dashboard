"use client";

import { TrendPlot } from "@/components/report/trend-plot";
import { trendScale } from "@/components/report/trend-scale";
import { checks } from "@/config/checks";
import type { CountByCheck, ToolTrends } from "@/lib/api/tools";
import { formatNumber } from "@/lib/format";
import { periodLabels } from "@/lib/ranges";
import type { Period } from "@/lib/routes";

import { checkTips } from "../_lib";

const trendKeys = ["grade", "cbac"] as const;

export type TrendCardsProps = {
  trends: ToolTrends;
  totals: CountByCheck;
  previousTotals: CountByCheck;
  range: Period;
};

/** GRADE and CBAC incidents over time, side by side on one scale so the two can be compared. */
export function TrendCards({ trends, totals, previousTotals, range }: TrendCardsProps) {
  const scale = trendScale(
    Math.max(...trendKeys.flatMap((key) => trends[key].map((point) => point.value))),
  );
  const { current, previous: period } = periodLabels(range);

  return trendKeys.map((key) => {
    const { label, description, color } = checks[key];
    const points = trends[key];
    const total = totals[key];
    const previous = previousTotals[key];
    const change = total - previous;
    const percent = previous ? Math.abs((change / previous) * 100) : 100;
    const amount = formatNumber(Math.abs(change));
    const isCompared = period !== null;
    const changeText = change
      ? `${amount} ${change > 0 ? "more" : "fewer"} than the ${period}`
      : "no change";

    return (
      <section key={key} className="fr-c tl-c" data-check={key}>
        <div className="fs-h">
          <b title={`${label}: ${checkTips[key]}`}>{label} incidents</b>
          <em>{description}</em>
        </div>
        <div className="tl-n">
          <b>{formatNumber(total)}</b>
          {isCompared ? (
            <p className={change > 0 ? "up" : change < 0 ? "down" : undefined}>
              {change ? (
                <>
                  <span>
                    {change > 0 ? "+" : "−"} {amount}
                  </span>
                  <i>{percent < 0.1 ? "<0.1" : percent.toFixed(1)}%</i>
                </>
              ) : (
                <span>No change</span>
              )}
              <em>vs {period}</em>
            </p>
          ) : null}
        </div>
        <TrendPlot
          label={`${label} incidents ${current}: ${formatNumber(total)}${isCompared ? `, ${changeText}` : ""}`}
          lines={[{ label, color, values: points.map((point) => point.value) }]}
          axis={points.map((point) => point.axis)}
          scale={scale}
          readout={(index) => (
            <>
              <b>{points[index]?.label}</b>
              <span>
                {label} incidents<b>{formatNumber(points[index]?.value ?? 0)}</b>
              </span>
            </>
          )}
        />
      </section>
    );
  });
}
