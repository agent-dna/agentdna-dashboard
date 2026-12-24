const NICE = [1, 2, 3, 4, 5, 6, 8, 10, 15, 20, 25, 30, 40, 50, 60, 80];

/** A round top value and 3 to 5 even steps below it, as close to the highest point as possible. */
export function trendScale(highest: number): { max: number; steps: number } {
  const top = Math.max(1, highest);
  let best = { max: Number.POSITIVE_INFINITY, steps: 3 };
  for (const steps of [3, 4, 5]) {
    const power = 10 ** Math.max(0, Math.floor(Math.log10(top / steps / 80)) + 1);
    const step = [...NICE, ...NICE.map((n) => n * 10)].find((n) => n * power * steps >= top);
    if (step !== undefined && step * power * steps < best.max)
      best = { max: step * power * steps, steps };
  }
  return best;
}

/** 950 → "950", 12_400 → "12k", 1_163_847 → "1.16M" */
export function shortNumber(value: number) {
  if (value >= 1e6) return `${Number((value / 1e6).toFixed(value >= 1e7 ? 0 : 2))}M`;
  if (value >= 1e4) return `${Math.round(value / 1e3)}k`;
  return Math.round(value).toLocaleString("en-US");
}
