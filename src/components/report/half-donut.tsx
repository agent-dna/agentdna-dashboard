import { formatNumber } from "@/lib/format";

const TICKS = 46;
const CENTER = { x: 120, y: 116 };
const RADIUS = { inner: 70, outer: 108 };

export type DonutSlice = { label: string; value: number; color: string };

/** Half circle of ticks, coloured by share, with the total in the middle. Pair it with a legend. */
export function HalfDonut({ slices, label }: { slices: readonly DonutSlice[]; label: string }) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);

  const colorAt = (share: number) => {
    let end = 0;
    for (const slice of slices) {
      end += slice.value / total;
      if (share <= end) return slice.color;
    }
    return slices.at(-1)?.color;
  };

  return (
    <svg
      className="donut"
      viewBox="0 0 240 124"
      width={240}
      height={124}
      strokeWidth={2.4}
      strokeLinecap="round"
      aria-hidden="true"
    >
      {Array.from({ length: TICKS }, (_, index) => {
        const share = (index + 0.5) / TICKS;
        const angle = Math.PI * (1 - share);
        const at = (radius: number) => ({
          x: (CENTER.x + radius * Math.cos(angle)).toFixed(1),
          y: (CENTER.y - radius * Math.sin(angle)).toFixed(1),
        });
        const from = at(RADIUS.inner);
        const to = at(RADIUS.outer);
        return (
          <line
            key={index}
            className="tk"
            style={{ "--d": index }}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            stroke={colorAt(share)}
          />
        );
      })}
      <text x={CENTER.x} y={CENTER.y - 12} textAnchor="middle" className="dn">
        {formatNumber(total)}
      </text>
      <text x={CENTER.x} y={CENTER.y + 4} textAnchor="middle" className="dl">
        {label}
      </text>
    </svg>
  );
}
