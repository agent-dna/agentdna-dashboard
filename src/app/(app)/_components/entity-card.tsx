"use client";

import Link from "next/link";
import { type PointerEvent, useState } from "react";

import { useTooltip } from "@/components/overlays/tooltip";
import { Icon } from "@/components/ui/icon";
import type { HomeReport } from "@/lib/api/home";
import { formatNumber, percentOf } from "@/lib/format";
import { agentsHref } from "@/lib/routes";
import { splitTicks } from "@/lib/share";
import { cn } from "@/lib/utils";

const TICKS = 100;

const kinds = {
  agents: { title: "Agents", unit: "agents", did: "ran an intent", href: agentsHref() },
  apps: { title: "Apps", unit: "apps", did: "were called", href: "/apps" },
} as const;

const parts = [
  { key: "bad", label: "With incidents", color: "var(--risk-c)" },
  { key: "fine", label: "Without", color: "var(--risk-l)" },
] as const;
type Part = (typeof parts)[number]["key"];

/** How many agents or apps were active, and how many of all had an incident. Picking a part highlights it. */
export function EntityCard({
  kind,
  counts,
  label,
}: {
  kind: keyof typeof kinds;
  counts: HomeReport["agents"];
  label: string;
}) {
  const tooltip = useTooltip();
  const [selected, setSelected] = useState<Part | null>(null);
  const { title, unit, did, href } = kinds[kind];
  const { active, total, withIncident } = counts;
  const values: Record<Part, number> = {
    bad: withIncident ?? 0,
    fine: total - (withIncident ?? 0),
  };
  const ticks = splitTicks(
    parts.map(({ key }) => values[key]),
    TICKS,
  );

  const toggle = (part: Part) => {
    tooltip.hide();
    setSelected(selected === part ? null : part);
  };

  const showPart =
    ({ key, label: name, color }: (typeof parts)[number]) =>
    (event: PointerEvent) =>
      tooltip.show(
        <div className="tip1">
          <span className="sq" style={{ background: color }} />
          <span>{name}</span>
          <b className="num">{formatNumber(values[key])}</b>
          <span className="pc num">{Math.round(percentOf(values[key], total))}%</span>
        </div>,
        { x: event.clientX, y: event.clientY },
      );

  return (
    <section className="card ent" id={kind} aria-label={title}>
      <div className="head">
        <span className="card-title">{title}</span>
        <Link className="link" href={href} aria-label={`View all ${unit}`}>
          View all
          <Icon name="arrow" />
        </Link>
      </div>
      <div className="total">
        <div>
          <span className="big num">{formatNumber(active ?? total)}</span>
          <span className="unit">{unit}</span>
        </div>
      </div>
      <div className="desc">
        {active === null ? "in total" : `${did} ${label} · ${formatNumber(total)} in total`}
      </div>
      {withIncident === null ? null : (
        <>
          <div className={cn("strip tk", selected && "has-sel")} style={{ "--n": TICKS }}>
            {parts.map((part, index) =>
              ticks[index] ? (
                <button
                  key={part.key}
                  type="button"
                  className={cn(selected === part.key && "sel")}
                  style={{ gridColumn: `span ${ticks[index]}`, "--c": part.color }}
                  aria-label={`${part.label}: ${values[part.key]} ${unit}`}
                  aria-pressed={selected === part.key}
                  onClick={() => toggle(part.key)}
                  onPointerMove={showPart(part)}
                  onPointerLeave={tooltip.hide}
                >
                  {Array.from({ length: ticks[index] }, (_, tick) => (
                    <i key={tick} />
                  ))}
                </button>
              ) : null,
            )}
          </div>
          <div className="keys">
            {parts.map(({ key, label: name, color }) => (
              <button
                key={key}
                type="button"
                aria-pressed={selected === key}
                onClick={() => toggle(key)}
              >
                <span className="sq" style={{ background: color }} />
                <b className="num">{formatNumber(values[key])}</b>
                {name}
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
