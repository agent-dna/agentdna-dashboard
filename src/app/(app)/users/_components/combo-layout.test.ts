import { expect, it } from "vitest";

import type { Combo } from "@/lib/api/combos";

import { byUse, CHART_HEIGHT, fitting, flowLayout, spread } from "./combo-layout";

const named = (ids: string) => [...ids].map((id) => ({ id, name: id }));
const combo = (agents: string, apps: string, intents: number): Combo => ({
  id: `${agents}|${apps}`,
  agents: named(agents),
  isHandOver: false,
  apps: named(apps),
  intents,
});
const combos = [combo("a", "x", 6), combo("ab", "xy", 3), combo("b", "y", 1)];

it("ranks agents and apps by use", () => {
  expect(byUse(combos, ({ agents }) => agents).map(({ id, intents }) => [id, intents])).toEqual([
    ["a", 9],
    ["b", 4],
  ]);
});

it("leaves out combinations that need too many rows, but never all", () => {
  expect(fitting(combos, 6, 4)).toHaveLength(3);
  expect(fitting(combos, 6, 3)).toHaveLength(1);
  expect(fitting(combos, 6, 0)).toHaveLength(1);
});

it("keeps labels apart and inside the area", () => {
  const spaced = spread([240, 238, 10], 22);
  expect(Math.abs((spaced[0] ?? 0) - (spaced[1] ?? 0))).toBeGreaterThanOrEqual(22);
  expect(Math.max(...spaced)).toBeLessThanOrEqual(CHART_HEIGHT - 11);
  expect(spaced[2]).toBe(11);
});

it("fills each side of the flow with its bands, without overlap", () => {
  const { agents, apps, bands } = flowLayout(combos);
  for (const block of [...agents, ...apps]) {
    expect(block.y).toBeGreaterThanOrEqual(-0.001);
    expect(block.y + block.height).toBeLessThanOrEqual(CHART_HEIGHT + 0.001);
  }
  const total = bands.reduce((sum, band) => sum + band.height, 0);
  expect(agents.reduce((sum, block) => sum + block.height, 0)).toBeCloseTo(total);
  expect(apps.reduce((sum, block) => sum + block.height, 0)).toBeCloseTo(total);
});
