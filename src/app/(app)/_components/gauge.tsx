"use client";

import { type PointerEvent, useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

const TICKS = 60;
const SIZE = { width: 330, height: 165 };
const CENTER = { x: 165, y: 163 };
const RADIUS = { inner: 122, outer: 162 };
const DURATION = 520;

export type GaugeProps = {
  /** What the gauge says, for screen readers. */
  label: string;
  /** Adds up to 1. The first one is the number in the middle. */
  shares: readonly number[];
  colors: readonly string[];
  /** The share in focus: the others fade. */
  hot: number | null;
  onPoint: (index: number | null, at: { x: number; y: number }) => void;
};

/** Half circle of ticks, coloured by share. Moves to new shares when they change. */
export function Gauge({ label, shares, colors, hot, onPoint }: GaugeProps) {
  const shown = useEased(shares);

  const segmentAt = (tick: number) => {
    const middle = (tick + 0.5) / TICKS;
    let end = 0;
    for (const [index, share] of shown.entries()) {
      end += share;
      if (middle <= end + 1e-9) return index;
    }
    return null;
  };

  /** The whole band reacts, also between the thin ticks. */
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * SIZE.width - CENTER.x;
    const y = CENTER.y - ((event.clientY - box.top) / box.height) * SIZE.height;
    const distance = Math.hypot(x, y);
    const isOnBand = distance > RADIUS.inner - 14 && distance < RADIUS.outer + 14 && y > -10;
    const tick = Math.floor((1 - Math.atan2(Math.max(y, 0), x) / Math.PI) * TICKS);
    onPoint(isOnBand ? segmentAt(Math.min(TICKS - 1, tick)) : null, {
      x: event.clientX,
      y: event.clientY,
    });
  };

  return (
    <div
      className={cn("gauge-wrap", hot !== null && "dim")}
      onPointerMove={onPointerMove}
      onPointerLeave={() => onPoint(null, { x: 0, y: 0 })}
    >
      <svg
        width={SIZE.width}
        height={SIZE.height}
        viewBox={`0 0 ${SIZE.width} ${SIZE.height}`}
        role="img"
        aria-label={label}
        strokeWidth={3}
        strokeLinecap="round"
      >
        {Array.from({ length: TICKS }, (_, tick) => {
          const angle = Math.PI * (1 - (tick + 0.5) / TICKS);
          const segment = segmentAt(tick);
          // An empty tick between two colours keeps them apart without relying on colour.
          const isGap = tick > 0 && segment !== segmentAt(tick - 1);
          const color = segment === null ? "#EDEDF0" : colors[segment];
          return (
            <line
              key={tick}
              className={cn(segment !== null && segment === hot && "hot")}
              x1={(CENTER.x + RADIUS.inner * Math.cos(angle)).toFixed(1)}
              y1={(CENTER.y - RADIUS.inner * Math.sin(angle)).toFixed(1)}
              x2={(CENTER.x + RADIUS.outer * Math.cos(angle)).toFixed(1)}
              y2={(CENTER.y - RADIUS.outer * Math.sin(angle)).toFixed(1)}
              stroke={isGap ? "transparent" : color}
            />
          );
        })}
      </svg>
      <div className="gauge-value">{Math.round((shown[0] ?? 0) * 100)}%</div>
    </div>
  );
}

/** Follows `target`, moving to a new one over half a second. */
function useEased(target: readonly number[]) {
  const [shown, setShown] = useState(target);
  const latest = useRef(target);
  const key = target.join();

  useEffect(() => {
    const to = key.split(",").map(Number);
    const from = latest.current;
    if (from.join() === key) return;
    const duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : DURATION;
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const progress = duration ? Math.max(0, Math.min(1, (now - start) / duration)) : 1;
      const eased = 1 - (1 - progress) ** 3;
      latest.current = to.map((end, i) => (from[i] ?? 0) + (end - (from[i] ?? 0)) * eased);
      setShown(latest.current);
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [key]);

  return shown;
}
