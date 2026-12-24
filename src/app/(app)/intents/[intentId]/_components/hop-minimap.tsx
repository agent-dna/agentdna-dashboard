"use client";

import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";

import type { IntentFlow } from "@/lib/intent-page/flow";
import { cn } from "@/lib/utils";

const statusClasses = { ok: "", incident: "mm-inc", rejected: "mm-rej", warning: "mm-wrn" };

/**
 * One cell per hop. The frame shows which part of the list is on screen: drag to scroll the list, click a
 * cell to go to that hop.
 */
export function HopMinimap({
  hops,
  current,
  isSequence,
  visible,
  onScrollTo,
  onSelect,
}: {
  hops: IntentFlow["hops"];
  current: number;
  isSequence: boolean;
  /** First and last hop on screen. */
  visible: { first: number; last: number } | null;
  onScrollTo: (hop: number) => void;
  onSelect: (hop: number) => void;
}) {
  const press = useRef<{ x: number; hasMoved: boolean }>(null);
  const [isDragging, setIsDragging] = useState(false);
  const total = hops.length;

  const hopUnder = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const index = Math.floor(((event.clientX - box.left) / box.width) * total);
    return Math.max(1, Math.min(total, index + 1));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const target = {
      ArrowRight: current + 1,
      ArrowLeft: current - 1,
      Home: 1,
      End: total,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    onSelect(target);
  };

  return (
    <div
      className={cn("mm", isDragging && "drag")}
      role="slider"
      tabIndex={0}
      aria-label="Chain overview. Drag to scroll, click to open a hop."
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={current}
      aria-valuetext={`Hop ${current}: ${hops[current - 1]?.title ?? ""}`}
      onKeyDown={onKeyDown}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        press.current = { x: event.clientX, hasMoved: false };
        setIsDragging(true);
      }}
      onPointerMove={(event) => {
        if (!press.current) return;
        if (!press.current.hasMoved && Math.abs(event.clientX - press.current.x) < 3) return;
        press.current.hasMoved = true;
        onScrollTo(hopUnder(event));
      }}
      onPointerUp={(event) => {
        if (press.current && !press.current.hasMoved) onSelect(hopUnder(event));
        press.current = null;
        setIsDragging(false);
      }}
      onPointerCancel={() => {
        press.current = null;
        setIsDragging(false);
      }}
    >
      {hops.map((hop) => (
        <i
          key={hop.n}
          className={
            isSequence && hop.n > current
              ? "mm-pend"
              : cn(statusClasses[hop.status], hop.n === current && "mm-cur")
          }
          title={`Hop ${hop.n} · ${hop.title}`}
        />
      ))}
      {visible ? (
        <span
          className="vw"
          style={{
            left: `${((visible.first - 1) / total) * 100}%`,
            width: `${((visible.last - visible.first + 1) / total) * 100}%`,
          }}
        />
      ) : null}
    </div>
  );
}
