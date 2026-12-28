"use client";

import type { Route } from "next";
import Link from "next/link";
import { type PointerEvent, type ReactNode, useRef } from "react";

import { formatNumber } from "@/lib/format";

import { shortNumber, trendScale } from "./trend-scale";

export type RankedBar = {
  id: string | number;
  title: string;
  /** Left of the bar. The title when left out. */
  head?: ReactNode;
  /** The bar is split into these. Their counts add up to its length. */
  parts: readonly { label: string; count: number; color: string }[];
  /** More lines for the readout. */
  facts?: readonly { label: string; value: string }[];
  /** Where the row leads: a page, or something on this one. */
  action: Route | (() => void);
};

const totalOf = ({ parts }: RankedBar) => parts.reduce((sum, { count }) => sum + count, 0);

/** Gap between the pointer and the readout, and between the readout and the row's edge. */
const TIP_GAP = 12;
const EDGE_GAP = 8;

/** Horizontal bars over a dashed axis, longest first. Point at a row to read it. */
export function RankedBars({ bars, unit }: { bars: readonly RankedBar[]; unit: string }) {
  const { max, steps } = trendScale(Math.max(...bars.map(totalOf)));
  return (
    <div className="tb-l">
      <div className="tb-g" aria-hidden="true">
        {Array.from({ length: steps + 1 }, (_, i) => (
          <i key={i} style={{ left: `${((i / steps) * 100).toFixed(2)}%` }}>
            <em>{shortNumber((max * i) / steps)}</em>
          </i>
        ))}
      </div>
      {bars.map((bar) => (
        <Bar key={bar.id} bar={bar} unit={unit} max={max} />
      ))}
    </div>
  );
}

function Bar({ bar, unit, max }: { bar: RankedBar; unit: string; max: number }) {
  const tipRef = useRef<HTMLSpanElement>(null);
  const { title, head, parts, facts = [], action } = bar;
  const total = totalOf(bar);
  const lines: { label: string; value: string; color?: string }[] = [
    ...(parts.length > 1
      ? parts.map(({ label, count, color }) => ({ label, value: formatNumber(count), color }))
      : []),
    { label: unit, value: formatNumber(total) },
    ...facts,
  ];

  /** The readout follows the pointer and stays inside the row. */
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const tip = tipRef.current;
    if (!tip) return;
    const row = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - row.left;
    const isOver = x + TIP_GAP + tip.offsetWidth > row.width;
    const left = isOver ? x - TIP_GAP - tip.offsetWidth : x + TIP_GAP;
    tip.style.left = `${Math.max(EDGE_GAP, left)}px`;
  };

  const shared = {
    className: "tb-r",
    "aria-label": `${title}: ${lines.map(({ label, value }) => `${label} ${value}`).join(", ")}`,
    onPointerMove,
    children: (
      <>
        {head ?? <b>{title}</b>}
        <span className="tb-b">
          <span className="tb-s" style={{ "--w": (total / max).toFixed(4) }}>
            {parts.map(({ label, count, color }) => (
              <i key={label} style={{ flex: count, "--c": color }} />
            ))}
          </span>
          <span>{formatNumber(total)}</span>
        </span>
        <span ref={tipRef} className="pt-rd" aria-hidden="true">
          <b>{title}</b>
          {lines.map(({ label, value, color }) => (
            <span key={label}>
              <em>
                {color ? <s className="tb-sw" style={{ background: color }} /> : null}
                {label}
              </em>
              <b>{value}</b>
            </span>
          ))}
        </span>
      </>
    ),
  };
  return typeof action === "function" ? (
    <button type="button" onClick={action} {...shared} />
  ) : (
    <Link href={action} {...shared} />
  );
}
