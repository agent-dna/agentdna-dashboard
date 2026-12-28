import { type DonutSlice, HalfDonut } from "@/components/report/half-donut";
import type { AgentDetail } from "@/lib/api/agents";
import { formatNumber } from "@/lib/format";
import { agentRangeLabels } from "@/lib/ranges";
import type { AgentRangeKey } from "@/lib/routes";

import { shareOut } from "./agent-model";

export const donutColors = ["#4f5bd5", "#2a9d8f", "#e0a43a", "#b3b8c2"] as const;
const [, , , OTHER_COLOR] = donutColors;

/** Half donut with the three most common errors, the rest as Other. */
export function TopErrors({
  errors,
  range,
}: {
  /** Most frequent first. */
  errors: AgentDetail["errors"];
  range: AgentRangeKey;
}) {
  const total = errors.reduce((sum, error) => sum + error.count, 0);
  const other = errors.slice(3).reduce((sum, error) => sum + error.count, 0);
  const slices: DonutSlice[] = [
    ...errors.slice(0, 3).map(({ name, count }, index) => ({
      label: name,
      value: count,
      color: donutColors[index] ?? OTHER_COLOR,
    })),
    ...(other ? [{ label: "Other", value: other, color: OTHER_COLOR }] : []),
  ];
  const percents = shareOut(
    slices.map((slice) => slice.value),
    100,
  );

  return (
    <section className="ag-box ag-err">
      <div className="bh">
        <b>Top incidents</b>
        <span className="faint">{agentRangeLabels[range].current.replace("in the ", "")}</span>
      </div>
      {total === 0 ? (
        <p className="pad faint">No incidents in this period.</p>
      ) : (
        <div className="ag-donut">
          <HalfDonut slices={slices} label={total === 1 ? "incident" : "incidents"} />
          <div className="lg">
            {slices.map((slice, index) => (
              <div key={slice.label} className="lg-r" style={{ "--r": index }}>
                <span className="sw" style={{ background: slice.color }} />
                <span>{slice.label}</span>
                <b className="num">{formatNumber(slice.value)}</b>
                <span className="pc num">{percents[index]}%</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
