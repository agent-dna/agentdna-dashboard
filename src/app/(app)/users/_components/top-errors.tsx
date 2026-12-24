import { wholePercents } from "@/lib/share";
import { HalfDonut } from "@/components/report/half-donut";
import type { UserDetail } from "@/lib/api/users";
import { formatNumber } from "@/lib/format";

import { topErrors } from "../_lib";

const colors = ["#4f5bd5", "#2a9d8f", "#e0a43a"];
const OTHER_COLOR = "#b3b8c2";

/** The three most common errors and the rest, as a gauge with a legend. */
export function TopErrors({ errors, period }: { errors: UserDetail["errors"]; period: string }) {
  const { top, other } = topErrors(errors);
  const slices = [
    ...top.map(({ name, count }, index) => ({
      label: name,
      value: count,
      color: colors[index] ?? OTHER_COLOR,
    })),
    ...(other ? [{ label: "Other", value: other, color: OTHER_COLOR }] : []),
  ];
  const shares = wholePercents(slices.map((slice) => slice.value));
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);

  return (
    <section className="ag-box ag-err">
      <div className="bh">
        <b>Top errors</b>
        <span className="faint">{period}</span>
      </div>
      {total ? (
        <div className="ag-donut">
          <HalfDonut slices={slices} label={total === 1 ? "incident" : "incidents"} />
          <div className="lg">
            {slices.map((slice, index) => (
              <div key={slice.label} className="lg-r" style={{ "--r": index }}>
                <span className="sw" style={{ background: slice.color }} />
                <span>{slice.label}</span>
                <b className="num">{formatNumber(slice.value)}</b>
                <span className="pc num">{shares[index]}%</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="pad faint">No incidents in this period.</p>
      )}
    </section>
  );
}
