"use client";

import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { useTooltip } from "@/components/overlays/tooltip";
import { Icon, type IconName } from "@/components/ui/icon";
import type { HomeReport } from "@/lib/api/home";
import { formatNumber } from "@/lib/format";
import { intentHref, intentsHref } from "@/lib/routes";
import { wholePercents } from "@/lib/share";

import { Gauge } from "./gauge";

type Outcome = keyof HomeReport["intents"];

const outcomes: readonly {
  key: Outcome;
  label: string;
  icon: IconName;
  color: string;
  href: Route;
}[] = [
  {
    key: "successful",
    label: "Successful",
    icon: "check",
    color: "#2B52C6",
    href: intentsHref({ filter: "safe" }),
  },
  {
    key: "withIncident",
    label: "With incident",
    icon: "alert",
    color: "#D62000",
    href: intentsHref({ filter: "threats" }),
  },
];

export type IntentsPanelProps = Pick<HomeReport, "intents" | "critical"> & {
  label: string;
};

/** Left half of the top card: how many intents went through. */
export function IntentsPanel({ intents, critical, label }: IntentsPanelProps) {
  const router = useRouter();
  const tooltip = useTooltip();
  const [hot, setHot] = useState<number | null>(null);

  const values = outcomes.map(({ key }) => intents[key]);
  const total = values.reduce((sum, value) => sum + value, 0);
  const percents = wholePercents(values);

  const point = (index: number | null, at: { x: number; y: number }) => {
    setHot(index);
    const outcome = index === null ? undefined : outcomes[index];
    if (index === null || !outcome) return tooltip.hide();
    tooltip.show(
      <>
        <div className="t">{outcome.label}</div>
        <div className="r">
          <span className="sq" style={{ background: outcome.color }} />
          Intents<b>{formatNumber(values[index] ?? 0)}</b>
        </div>
        <div className="r">
          <span className="sq" />
          Share<b>{percents[index]}%</b>
        </div>
      </>,
      at,
    );
  };

  return (
    <div className="left">
      <div className="head">
        <span className="card-title">Intents</span>
        <span className="card-sub">
          <span className="num">{formatNumber(total)}</span> {label}
        </span>
      </div>
      <Gauge
        label={`${percents[0]}% of ${formatNumber(total)} intents successful, ${percents[1]}% with incident`}
        shares={values.map((value) => (total ? value / total : 0))}
        colors={outcomes.map(({ color }) => color)}
        hot={hot}
        onPoint={point}
      />
      <div className="gauge-caption">
        <span className="num">{formatNumber(intents.successful)}</span> of{" "}
        <span className="num">{formatNumber(total)}</span> intents
      </div>
      <div className="legend3">
        {outcomes.map((outcome, index) => (
          <button
            key={outcome.key}
            type="button"
            aria-label={`${outcome.label}: ${formatNumber(values[index] ?? 0)}, ${percents[index]}%. Show them`}
            onPointerEnter={() => setHot(index)}
            onPointerLeave={() => setHot(null)}
            onClick={() => router.push(outcome.href)}
          >
            <div className="lab">
              <span className="lg-i" style={{ color: outcome.color }}>
                <Icon name={outcome.icon} />
              </span>
              <span>{outcome.label}</span>
            </div>
            <div className="val">
              <b className="num">{formatNumber(values[index] ?? 0)}</b>
              <span className="num">{percents[index]}%</span>
            </div>
          </button>
        ))}
      </div>
      {critical ? (
        <div className="crit-line">
          <span className="edot red" />
          <b>Critical</b>
          <span className="ct" title={critical.detail}>
            {critical.summary}
          </span>
          <Link className="cx-inspect" href={intentHref(critical.intentId)}>
            Inspect
            <Icon name="arrow" />
          </Link>
        </div>
      ) : null}
    </div>
  );
}
