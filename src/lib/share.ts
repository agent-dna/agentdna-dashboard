const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

/** Whole percentages that always add up to 100. */
export function wholePercents(values: readonly number[]) {
  return splitEvenly(values, 100, 0);
}

/**
 * Splits `count` ticks between the values, whole ticks only. Every value above zero gets at least one,
 * so a small group never disappears from the chart.
 */
export const splitTicks = (values: readonly number[], count: number) =>
  splitEvenly(values, count, 1);

/** Rounds each share down (but to `least`), then gives what is left to those that lost the most. */
function splitEvenly(values: readonly number[], count: number, least: 0 | 1) {
  const total = sum(values);
  if (!total) return values.map(() => 0);
  const exact = values.map((value) => (value / total) * count);
  const shares = exact.map((share) => (share > 0 ? Math.max(least, Math.floor(share)) : 0));
  const byLoss = exact
    .map((share, index) => ({ index, lost: share - Math.floor(share) }))
    .filter(({ index }) => (exact[index] ?? 0) > 0)
    .sort((a, b) => b.lost - a.lost);

  let left = count - sum(shares);
  for (let turn = 0; left > 0; turn++, left--) {
    const index = byLoss[turn % byLoss.length]?.index ?? 0;
    shares[index] = (shares[index] ?? 0) + 1;
  }
  for (; left < 0; left++) {
    const largest = shares.indexOf(Math.max(...shares));
    shares[largest] = (shares[largest] ?? 0) - 1;
  }
  return shares;
}
