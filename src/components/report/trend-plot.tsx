"use client";

import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import { cn } from "@/lib/utils";

import { shortNumber } from "./trend-scale";

export type TrendLine = {
  /** Unique within the plot; also the name at the line's end when there are several. */
  label: string;
  color: string;
  /** Replaces the line's sample next to its name. */
  swatch?: ReactNode;
  /** One value per point, oldest first. Every line has the same number of points. */
  values: readonly number[];
};

export type TrendPlotProps = {
  /** What the chart says, for screen readers. */
  label: string;
  lines: readonly TrendLine[];
  /** Axis label of each point. */
  axis: readonly string[];
  /** From `trendScale`. Give charts that are compared the same one. */
  scale: { max: number; steps: number };
  /** Number of gaps between the labels under the chart. */
  axisGaps?: number;
  /** The line in focus: it gets the ticks under it and the others fade. */
  focus?: number | null;
  /** Text shown while pointing at a point. */
  readout: (index: number) => ReactNode;
};

const TICK = 5;
const NAME_HEIGHT = 15;

/** Line chart over a dashed grid. Read it with the pointer or with ← →. */
export function TrendPlot({
  label,
  lines,
  axis,
  scale,
  axisGaps = 5,
  focus = null,
  readout,
}: TrendPlotProps) {
  const id = useId();
  const areaRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [active, setActive] = useState<number | null>(null);

  // Drawn in real pixels, so every tick is exactly one pixel wide.
  useEffect(() => {
    const area = areaRef.current;
    if (!area || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() =>
      setSize({ width: area.clientWidth, height: area.clientHeight }),
    );
    observer.observe(area);
    return () => observer.disconnect();
  }, []);

  const { width, height } = size;
  const last = axis.length - 1;
  const isSingle = lines.length === 1;
  const shaded = isSingle ? 0 : focus;
  const left = (index: number) => (last > 0 ? (index / last) * 100 : 0);
  const y = (value: number) => height - (value / scale.max) * height;
  const points = lines.map((line) =>
    line.values.map((value, index) => ({ x: (left(index) / 100) * width, y: y(value) })),
  );
  const path = (list: readonly { x: number; y: number }[]) =>
    list.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("");

  const shadedPoints = shaded === null ? undefined : points[shaded];
  const ticks: { x: number; y: number }[] = [];
  if (shadedPoints && width > 0 && last > 0) {
    for (let x = 0; x < width; x += TICK) {
      const position = ((x + 0.5) / width) * last;
      const index = Math.min(last - 1, Math.floor(position));
      const from = shadedPoints[index];
      const to = shadedPoints[index + 1];
      if (!from || !to) continue;
      const top = from.y + (to.y - from.y) * (position - index);
      if (height - top > 1) ticks.push({ x, y: top });
    }
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const index = Math.round(((event.clientX - box.left) / box.width) * last);
    setActive(Math.max(0, Math.min(last, index)));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    setActive(active === null ? last : Math.max(0, Math.min(last, active + step)));
  };

  const activeLeft = active === null ? 0 : left(active);
  const isRight = activeLeft > 60;

  return (
    <div
      className="pt-plot tl-plot"
      tabIndex={0}
      role="img"
      aria-label={`${label}. Use the left and right arrow keys to read each point.`}
      onKeyDown={onKeyDown}
      onBlur={() => setActive(null)}
    >
      <div className="pt-y">
        {Array.from({ length: scale.steps + 1 }, (_, i) => (
          <span key={i} style={{ top: `${((i / scale.steps) * 100).toFixed(2)}%` }}>
            {shortNumber(scale.max * (1 - i / scale.steps))}
          </span>
        ))}
      </div>
      <div
        ref={areaRef}
        className="pt-a"
        onPointerMove={onPointerMove}
        onPointerLeave={() => setActive(null)}
      >
        <svg aria-hidden="true" viewBox={width ? `0 0 ${width} ${height}` : undefined}>
          {width ? (
            <>
              {shaded === null ? null : (
                <defs>
                  <Fade id={`${id}a`} color={lines[shaded]?.color} from={0.14} to={0} />
                  <Fade id={`${id}t`} color={lines[shaded]?.color} from={0.6} to={0.06} />
                </defs>
              )}
              {Array.from({ length: scale.steps + 1 }, (_, i) => {
                const line = Math.round((i / scale.steps) * height) + 0.5;
                return <line key={i} className="tl-grid" x1={0} x2={width} y1={line} y2={line} />;
              })}
              {isSingle && points[0] ? (
                <path
                  className="tl-area"
                  style={{ fill: `url(#${id}a)` }}
                  d={`${path(points[0])}V${height}H0Z`}
                />
              ) : null}
              {ticks.map((tick) => (
                <rect
                  key={tick.x}
                  x={tick.x}
                  y={tick.y.toFixed(1)}
                  width={1}
                  height={(height - tick.y).toFixed(1)}
                  fill={`url(#${id}t)`}
                />
              ))}
              {lines.map((line, index) => (
                <path
                  key={line.label}
                  className={
                    isSingle ? "tl-line" : cn("ml-line", focus !== null && focus !== index && "dim")
                  }
                  style={{ stroke: line.color }}
                  d={path(points[index] ?? [])}
                />
              ))}
            </>
          ) : null}
        </svg>
        {active === null ? null : (
          <>
            <i className="pt-cx" style={{ left: `${activeLeft}%` }} />
            {lines.map((line) => (
              <i
                key={line.label}
                className="pt-pt"
                style={{
                  left: `${activeLeft}%`,
                  top: `${100 - ((line.values[active] ?? 0) / scale.max) * 100}%`,
                  borderColor: line.color,
                }}
              />
            ))}
            <span
              className="pt-rd"
              style={{
                left: `clamp(0px, calc(${activeLeft}% + ${isRight ? "-12px" : "12px"}), 100%)`,
                transform: isRight ? "translateX(-100%)" : undefined,
              }}
            >
              {readout(active)}
            </span>
          </>
        )}
        {isSingle || !width ? null : (
          <LineNames
            focus={focus}
            height={height}
            lines={lines.map((line, index) => ({
              ...line,
              y: points[index]?.at(-1)?.y ?? height,
            }))}
          />
        )}
      </div>
      <div className="pt-x">
        {Array.from({ length: axisGaps + 1 }, (_, i) => {
          const index = Math.round((i * last) / axisGaps);
          return (
            <span key={i} style={{ left: `${left(index).toFixed(2)}%` }}>
              {axis[index]}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function Fade({ id, color, from, to }: { id: string; color?: string; from: number; to: number }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={color} stopOpacity={from} />
      <stop offset="1" stopColor={color} stopOpacity={to} />
    </linearGradient>
  );
}

/** Each line's name at its end, nudged apart so names never overlap. */
function LineNames({
  lines,
  height,
  focus,
}: {
  lines: readonly (TrendLine & { y: number })[];
  height: number;
  focus: number | null;
}) {
  const sorted = lines.map((line, index) => ({ line, index })).sort((a, b) => a.line.y - b.line.y);
  const tops: number[] = [];
  for (const { line } of sorted) {
    const above = tops.at(-1);
    tops.push(above === undefined ? line.y : Math.max(line.y, above + NAME_HEIGHT));
  }
  const over = Math.max(0, (tops.at(-1) ?? 0) - height);

  return (
    <div className="ml-ends" aria-hidden="true">
      {sorted.map(({ line, index }, position) => (
        <span
          key={line.label}
          className={focus !== null && focus !== index ? "dim" : undefined}
          style={{ top: `${((tops[position] ?? 0) - over).toFixed(1)}px` }}
        >
          {line.swatch ?? <i style={{ background: line.color }} />}
          {line.label}
        </span>
      ))}
    </div>
  );
}
