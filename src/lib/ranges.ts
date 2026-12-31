import { z } from "zod";

import { type IsoDay, type Period, type PeriodKey, periodKeys, type RangeKey } from "@/lib/routes";

export type { Period };

const presetLabels: Record<PeriodKey, { current: string; previous: string | null }> = {
  "24h": { current: "in the last 24h", previous: "previous 24h" },
  "7d": { current: "in the last 7 days", previous: "previous 7 days" },
  "30d": { current: "in the last 30 days", previous: "previous 30 days" },
  all: { current: "all time", previous: null },
};

/**
 * One object per preset. The data functions are cached by the object they get, so everything that asks
 * for all time on a page has to ask with this one.
 */
const presets: Record<PeriodKey, { range: PeriodKey }> = {
  "24h": { range: "24h" },
  "7d": { range: "7d" },
  "30d": { range: "30d" },
  all: { range: "all" },
};
export const ALL_TIME: Period = presets.all;

type LimitedPeriod = { range: RangeKey } | { from: IsoDay; to: IsoDay };

export const isAllTime = (period: Period): period is { range: "all" } =>
  "range" in period && period.range === "all";
export const isLimited = (period: Period): period is LimitedPeriod => !isAllTime(period);

export const MAX_PERIOD_DAYS = 90;
const DAY_MS = 86_400_000;
const WEEK_MS = 7 * DAY_MS;
/** So that a chart of all time has enough points for its labels. */
const MIN_WEEKS = 6;

export const isIsoDay = (value: unknown): value is IsoDay => z.iso.date().safeParse(value).success;

/** Number of days from `from` up to and including `to`. */
export const daysBetween = (from: IsoDay, to: IsoDay) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1;

/** Why a range of days can't be used, or `undefined` when it can. */
export function periodProblem(from: string, to: string) {
  if (!isIsoDay(from) || !isIsoDay(to)) return "Pick both dates.";
  if (from > to) return "“From” must be on or before “To”.";
  if (daysBetween(from, to) > MAX_PERIOD_DAYS) return `Pick ${MAX_PERIOD_DAYS} days or fewer.`;
}

/** A page's period from the URL. All time when it has none, or one that can't be used. */
export function parsePeriod(params: Record<string, string | string[] | undefined>): Period {
  const { from, to } = params;
  if (isIsoDay(from) && isIsoDay(to) && !periodProblem(from, to)) return { from, to };
  return presets[z.enum(periodKeys).catch("all").parse(params.range)];
}

/** A period that comes from the browser. */
export const periodSchema: z.ZodType<Period> = z.union([
  z.strictObject({ range: z.enum(periodKeys) }),
  z
    .strictObject({ from: z.custom<IsoDay>(isIsoDay), to: z.custom<IsoDay>(isIsoDay) })
    .refine(({ from, to }) => !periodProblem(from, to)),
]);

/** Tells two periods apart, e.g. as a React key. */
export const periodId = (period: Period) => Object.values(period).join("_");

/** "12 Nov" */
export const formatDay = (day: IsoDay) =>
  new Date(day).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/**
 * `current`: "in the last 7 days", "all time", "from 12 Nov – 26 Nov".
 * `previous`: what it is compared with. `null` for all time, which has nothing before it.
 */
export const periodLabels = (period: Period) =>
  "range" in period
    ? presetLabels[period.range]
    : {
        current: `from ${formatDay(period.from)} – ${formatDay(period.to)}`,
        previous: "the days before",
      };

/** On its own: "last 7 days", "all time", "12 Nov – 26 Nov" */
export const periodName = (period: Period) =>
  periodLabels(period).current.replace(/^(in the|from) /, "");

/** The times a period covers, in epoch ms, and its hours or days for charts, oldest first. */
export type PeriodTimes = {
  start: number;
  end: number;
  /** Start of the period before, which is as long and ends where this one starts. */
  previousStart: number;
  slotMs: number;
  slots: number[];
};

/** All time depends on what there is: see `allTimeOf`. */
export function timesOf(period: LimitedPeriod, now: number): PeriodTimes {
  const [start, end] =
    "range" in period
      ? [now - rangeDays[period.range] * DAY_MS, now]
      : [Date.parse(period.from), Date.parse(period.to) + DAY_MS];
  const length = end - start;
  const slotMs = length <= DAY_MS ? DAY_MS / 24 : DAY_MS;
  return {
    start,
    end,
    previousStart: start - length,
    slotMs,
    slots: Array.from({ length: Math.round(length / slotMs) }, (_, i) => start + i * slotMs),
  };
}

/** All time in weeks, back to the first of `times`. There is no period before it. */
export function allTimeOf(times: readonly number[], now: number): PeriodTimes {
  const first = times.reduce((earliest, time) => Math.min(earliest, time), now);
  const weeks = Math.max(MIN_WEEKS, Math.ceil((now - first) / WEEK_MS));
  const start = now - weeks * WEEK_MS;
  return {
    start,
    end: now,
    previousStart: start,
    slotMs: WEEK_MS,
    slots: Array.from({ length: weeks }, (_, i) => start + i * WEEK_MS),
  };
}

/** What one point of a chart over the period covers. */
export const slotName = (period: Period) =>
  isLimited(period) ? (timesOf(period, 0).slotMs < DAY_MS ? "hour" : "day") : "week";

/** From when a page needs data, for the period alone and with the one before. All time needs everything. */
export function loadFrom(period: Period, now: number): { start: number; previousStart: number } {
  return isLimited(period) ? timesOf(period, now) : { start: 0, previousStart: 0 };
}

/** The times of any period. `known`: when everything loaded happened, for how far back all time goes. */
export const timesOfAny = (period: Period, now: number, known: readonly number[]) =>
  isLimited(period) ? timesOf(period, now) : allTimeOf(known, now);

export const isWithin = ({ start, end }: PeriodTimes, time: number) => time >= start && time < end;

const rangeDays: Record<RangeKey, number> = { "24h": 1, "7d": 7, "30d": 30 };

/** How many of `times` fall in each slot of the period. */
export function countPerSlot({ slots, slotMs, start }: PeriodTimes, times: readonly number[]) {
  const counts = slots.map(() => 0);
  for (const time of times) {
    const slot = Math.floor((time - start) / slotMs);
    const count = counts[slot];
    if (count !== undefined) counts[slot] = count + 1;
  }
  return counts;
}

/** Names of the slots: short ones under a chart ("3 Dec", "14:00") and longer ones for its readout. UTC. */
export function slotLabels({ slots, slotMs }: PeriodTimes) {
  const format = (time: number, options: Intl.DateTimeFormatOptions) =>
    new Date(time).toLocaleString("en-GB", { ...options, timeZone: "UTC" });
  const isHourly = slotMs < DAY_MS;
  return slots.map((time) => {
    const day = format(time, { day: "numeric", month: "short" });
    if (slotMs > DAY_MS)
      return { axis: day, label: `Week from ${day} ${new Date(time).getUTCFullYear()}` };
    const clock = format(time, { hour: "2-digit", minute: "2-digit" });
    return { axis: isHourly ? clock : day, label: isHourly ? `${day}, ${clock} UTC` : day };
  });
}
