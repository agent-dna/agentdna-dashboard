"use client";

import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useOptimistic, useTransition } from "react";

import { ButtonLink, IconButton } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icon";
import { Segmented } from "@/components/ui/segmented";
import { formatNumber } from "@/lib/format";
import { type RangeKey, rangeKeys } from "@/lib/routes";

const rangeOptions = rangeKeys.map((value) => ({ value, label: value }));

export type DetailBarProps = {
  /** The list this page belongs to. Escape goes back to it. */
  list: { label: string; href: Route };
  title: string;
  /** What it is, e.g. "tool". */
  noun: string;
  position: { index: number; total: number };
  previous: Route | null;
  next: Route | null;
  range: RangeKey;
  /** This page for each range. */
  rangeHrefs: Record<RangeKey, Route>;
};

/** Bar at the top of a detail page: the way back, previous and next, and the date range. */
export function DetailBar({
  list,
  title,
  noun,
  position,
  previous,
  next,
  range,
  rangeHrefs,
}: DetailBarProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [shownRange, setShownRange] = useOptimistic(range);

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    if (event.target instanceof Element && event.target.closest("input, textarea, select")) return;
    router.push(list.href);
  });
  // On `window`, so an open menu or panel on the page gets Escape first.
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  return (
    <header className="header ag-dh">
      <Link className="crumb" href={list.href}>
        {list.label}
      </Link>
      <Icon name="chevR" className="sep" />
      <h1 className="t">{title}</h1>
      <div className="right">
        <span className="faint num">
          {position.index + 1} / {formatNumber(position.total)}
        </span>
        <StepLink icon="chevL" label={`Previous ${noun}`} href={previous} />
        <StepLink icon="chevR" label={`Next ${noun}`} href={next} />
        <Segmented
          label="Date range"
          options={rangeOptions}
          value={shownRange}
          onChange={(value) =>
            startTransition(() => {
              setShownRange(value);
              router.push(rangeHrefs[value], { scroll: false });
            })
          }
        />
      </div>
    </header>
  );
}

function StepLink({ icon, label, href }: { icon: IconName; label: string; href: Route | null }) {
  if (!href) return <IconButton icon={icon} label={label} variant="ghost" disabled />;
  return <ButtonLink icon={icon} variant="ghost" className="icon" aria-label={label} href={href} />;
}
