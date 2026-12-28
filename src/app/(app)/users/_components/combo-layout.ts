import type { Combo } from "@/lib/api/combos";

/** Height of the drawing area in px. The same in every style, so the card never changes size. */
export const CHART_HEIGHT = 248;

type Named = Combo["agents"][number];

/** Every agent or app of the combinations once, the most used first. */
export function byUse(combos: readonly Combo[], of: (combo: Combo) => readonly Named[]) {
  const uses = new Map<string, Named & { intents: number }>();
  for (const combo of combos)
    for (const item of of(combo)) {
      const known = uses.get(item.id);
      if (known) known.intents += combo.intents;
      else uses.set(item.id, { ...item, intents: combo.intents });
    }
  return [...uses.values()].sort((a, b) => b.intents - a.intents);
}

/** The first combinations, up to `most`, that together have no more than `rows` agents and apps. */
export function fitting(combos: readonly Combo[], most: number, rows: number) {
  let count = Math.min(most, combos.length);
  const rowsOf = (list: readonly Combo[]) =>
    byUse(list, (combo) => combo.agents).length + byUse(list, (combo) => combo.apps).length;
  while (count > 1 && rowsOf(combos.slice(0, count)) > rows) count -= 1;
  return combos.slice(0, count);
}

/** Pushes labels apart that would overlap, then moves them all back inside the area. */
export function spread(positions: readonly number[], gap: number) {
  const sorted = positions.map((y, index) => ({ y, index })).sort((a, b) => a.y - b.y);
  let above = Number.NEGATIVE_INFINITY;
  for (const item of sorted) {
    item.y = Math.max(item.y, above + gap);
    above = item.y;
  }
  const over = Math.max(0, above - (CHART_HEIGHT - gap / 2));
  const result = positions.slice();
  for (const { y, index } of sorted) result[index] = Math.max(gap / 2, y - over);
  return result;
}

type Side = { key: string; items: readonly Named[]; intents: number; combos: Combo[] };
export type FlowBlock = Side & { y: number; height: number };

const GAP = 12;
const keyOf = (items: readonly Named[]) => items.map(({ id }) => id).join(" ");

/** Agents on the left, apps on the right, and a band between them per combination, as thick as its intents. */
export function flowLayout(combos: readonly Combo[]) {
  const sideOf = (of: (combo: Combo) => readonly Named[]) => {
    const blocks = new Map<string, Side>();
    for (const combo of combos) {
      const items = of(combo);
      const key = keyOf(items);
      const block = blocks.get(key) ?? { key, items, intents: 0, combos: [] };
      block.intents += combo.intents;
      block.combos.push(combo);
      blocks.set(key, block);
    }
    return [...blocks.values()].sort((a, b) => b.intents - a.intents);
  };
  const left = sideOf((combo) => combo.agents);
  const right = sideOf((combo) => combo.apps);
  const total = combos.reduce((sum, combo) => sum + combo.intents, 0);
  const scale = (CHART_HEIGHT - GAP * (Math.max(left.length, right.length) - 1)) / (total || 1);

  const place = (blocks: readonly Side[]): FlowBlock[] => {
    let y = (CHART_HEIGHT - total * scale - GAP * (blocks.length - 1)) / 2;
    return blocks.map((block) => {
      const placed = { ...block, y, height: block.intents * scale };
      y += placed.height + GAP;
      return placed;
    });
  };
  const agents = place(left);
  const apps = place(right);

  const ends = combos.map((combo) => ({
    combo,
    height: combo.intents * scale,
    agent: agents.findIndex(({ key }) => key === keyOf(combo.agents)),
    app: apps.findIndex(({ key }) => key === keyOf(combo.apps)),
    from: 0,
    to: 0,
  }));
  // Bands leave a block in the order of where they go, so they cross as little as possible.
  const nextLeft = agents.map(({ y }) => y);
  for (const band of ends.toSorted((a, b) => a.app - b.app)) {
    band.from = nextLeft[band.agent] ?? 0;
    nextLeft[band.agent] = band.from + band.height;
  }
  const nextRight = apps.map(({ y }) => y);
  for (const band of ends.toSorted((a, b) => a.agent - b.agent)) {
    band.to = nextRight[band.app] ?? 0;
    nextRight[band.app] = band.to + band.height;
  }
  return { agents, apps, bands: ends };
}
