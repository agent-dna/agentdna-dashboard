"use client";

import { TrendPlot } from "@/components/report/trend-plot";
import { trendScale } from "@/components/report/trend-scale";
import { Icon } from "@/components/ui/icon";
import type { AgentDetail } from "@/lib/api/agents";
import { formatNumber } from "@/lib/format";
import { agentRangeLabels } from "@/lib/ranges";
import type { AgentRangeKey } from "@/lib/routes";

/** The agent's intents and incidents over the range, on one scale. */
export function ActivityTrend({
  detail: { agent, trend, intentCounts, previousIntentCounts },
  range,
}: {
  detail: AgentDetail;
  range: AgentRangeKey;
}) {
  const lines = [
    { label: "Intents", color: "#4f5bd5", values: trend.map((slot) => slot.intents) },
    { label: "Incidents", color: "#d62000", values: trend.map((slot) => slot.incidents) },
  ];
  const { current, previous } = agentRangeLabels[range];

  return (
    <section className="ag-box fp-c">
      <div className="fp-th">
        <span className="ico">
          <Icon name="activity" />
        </span>
        <div>
          <b>Activity per {range === "24h" ? "hour" : range === "all" ? "week" : "day"}</b>
          <span>Intents it took part in, and incidents it caused</span>
        </div>
      </div>
      <p className="fp-tb">
        <b>{formatNumber(intentCounts.all)}</b>
        <span>
          intents {current}
          {previousIntentCounts
            ? `, ${formatNumber(previousIntentCounts.all)} in the ${previous}`
            : null}
        </span>
      </p>
      <div className="mtrend flex min-h-[232px] flex-1 flex-col">
        <TrendPlot
          label={`Intents and incidents ${current}: ${formatNumber(intentCounts.all)} intents, ${formatNumber(agent.incidents)} incidents`}
          lines={lines}
          axis={trend.map((slot) => slot.axis)}
          scale={trendScale(Math.max(...lines.flatMap(({ values }) => values)))}
          readout={(index) => (
            <>
              <b>{trend[index]?.label}</b>
              {lines.map(({ label, color, values }) => (
                <span key={label}>
                  <em>
                    <i className="ml-sw" style={{ background: color }} />
                    {label}
                  </em>
                  <b>{formatNumber(values[index] ?? 0)}</b>
                </span>
              ))}
            </>
          )}
        />
      </div>
    </section>
  );
}
