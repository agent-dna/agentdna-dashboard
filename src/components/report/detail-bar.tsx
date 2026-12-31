"use client";

import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent } from "react";

import { ButtonLink, IconButton } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icon";
import { formatNumber } from "@/lib/format";
import type { Period } from "@/lib/routes";

import { PeriodPicker } from "./period-picker";

export type DetailBarProps = {
  /** The list this page belongs to. Escape goes back to it. */
  list: { label: string; href: Route };
  title: string;
  /** What it is, e.g. "tool". */
  noun: string;
  /** Its place in the list. Leave out, with `previous` and `next`, when there is no list to step through. */
  position?: { index: number; total: number };
  previous?: Route | null;
  next?: Route | null;
  range: Period;
};

/** Bar at the top of a detail page: the way back, previous and next, and the date range. */
export function DetailBar({
  list,
  title,
  noun,
  position,
  previous = null,
  next = null,
  range,
}: DetailBarProps) {
  const router = useRouter();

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
        {position ? (
          <>
            <span className="faint num">
              {position.index + 1} / {formatNumber(position.total)}
            </span>
            <StepLink icon="chevL" label={`Previous ${noun}`} href={previous} />
            <StepLink icon="chevR" label={`Next ${noun}`} href={next} />
          </>
        ) : null}
        <PeriodPicker period={range} />
      </div>
    </header>
  );
}

function StepLink({ icon, label, href }: { icon: IconName; label: string; href: Route | null }) {
  if (!href) return <IconButton icon={icon} label={label} variant="ghost" disabled />;
  return <ButtonLink icon={icon} variant="ghost" className="icon" aria-label={label} href={href} />;
}
