"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useOptimistic, useState, useTransition } from "react";

import { MenuButton } from "@/components/overlays/menu";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Segmented } from "@/components/ui/segmented";
import { isTyping } from "@/components/workspace/shortcuts-handler";
import { formatDay, isAllTime, isIsoDay, type Period, periodProblem } from "@/lib/ranges";
import { type IsoDay, rangeKeys, withPeriod } from "@/lib/routes";

const options = rangeKeys.map((value) => ({ value, label: value }));

/** 24h / 7d / 30d, or under Custom all time or two dates. Kept in the URL of the page it is on. */
export function PeriodPicker({
  period,
  now,
  hasKeys = false,
}: {
  period: Period;
  /** When the data was loaded. */
  now?: number;
  /** The keys 1, 2 and 3 pick a preset. */
  hasKeys?: boolean;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(period);
  const custom = "from" in shown ? shown : null;
  const isAll = isAllTime(shown);

  const change = (next: Period) =>
    startTransition(() => {
      setShown(next);
      const { pathname: path, search } = window.location;
      router.push(withPeriod({ path, search }, next), { scroll: false });
    });

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (!hasKeys || event.metaKey || event.ctrlKey || event.altKey || isTyping(event)) return;
    const range = { 1: rangeKeys[0], 2: rangeKeys[1], 3: rangeKeys[2] }[event.key];
    if (range) change({ range });
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event);
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, []);

  return (
    <Segmented
      label="Date range"
      options={options}
      value={"range" in shown && shown.range !== "all" ? shown.range : null}
      onChange={(range) => change({ range })}
    >
      <MenuButton
        menuLabel="Custom date range"
        align="right"
        aria-pressed={isAll || custom !== null}
        content={(close) => (
          <CustomPeriod
            initial={custom}
            isAll={isAll}
            now={now}
            onCancel={close}
            onApply={(next) => {
              close();
              change(next);
            }}
          />
        )}
      >
        <Icon name="calendar" />
        {isAll
          ? "All time"
          : custom
            ? `${formatDay(custom.from)} – ${formatDay(custom.to)}`
            : "Custom"}
      </MenuButton>
    </Segmented>
  );
}

const toIsoDay = (time: number) => new Date(time).toISOString().slice(0, 10);

/** `days` before `day`. */
const daysBefore = (day: string, days: number) => toIsoDay(Date.parse(day) - days * 86_400_000);

function CustomPeriod({
  initial,
  isAll,
  now,
  onApply,
  onCancel,
}: {
  initial: { from: IsoDay; to: IsoDay } | null;
  /** All time is what the page shows now. */
  isAll: boolean;
  /** When the data was loaded, so the page and its sample data agree on "today". */
  now: number | undefined;
  onApply: (period: Period) => void;
  onCancel: () => void;
}) {
  const [today] = useState(() => toIsoDay(now ?? Date.now()));
  const [from, setFrom] = useState<string>(initial?.from ?? daysBefore(today, 14));
  const [to, setTo] = useState<string>(initial?.to ?? today);
  const [error, setError] = useState<string>();

  const monthStart = `${today.slice(0, 7)}-01`;
  const lastMonthEnd = daysBefore(monthStart, 1);
  const presets = [
    { label: "Today", from: today, to: today },
    { label: "Yesterday", from: daysBefore(today, 1), to: daysBefore(today, 1) },
    { label: "Last 14 days", from: daysBefore(today, 13), to: today },
    { label: "This month", from: monthStart, to: today },
    { label: "Last month", from: `${lastMonthEnd.slice(0, 7)}-01`, to: lastMonthEnd },
  ];

  const apply = () => {
    const problem = periodProblem(from, to);
    if (problem) return setError(problem);
    if (isIsoDay(from) && isIsoDay(to)) onApply({ from, to });
  };

  return (
    <form
      className="cal"
      onSubmit={(event) => {
        event.preventDefault();
        apply();
      }}
    >
      <div className="presets">
        <button type="button" aria-pressed={isAll} onClick={() => onApply({ range: "all" })}>
          All time
        </button>
        {presets.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              setFrom(preset.from);
              setTo(preset.to);
              setError(undefined);
            }}
          >
            {preset.label}
          </button>
        ))}
      </div>
      <label htmlFor="period-from">From</label>
      <input
        type="date"
        id="period-from"
        value={from}
        max={today}
        onChange={(event) => setFrom(event.target.value)}
      />
      <label htmlFor="period-to">To</label>
      <input
        type="date"
        id="period-to"
        value={to}
        max={today}
        onChange={(event) => setTo(event.target.value)}
      />
      <div className="err" role="alert">
        {error}
      </div>
      <div className="actions" style={{ padding: "4px 0 0" }}>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" style={{ height: 28, fontSize: 12 }}>
          Apply range
        </Button>
      </div>
    </form>
  );
}
