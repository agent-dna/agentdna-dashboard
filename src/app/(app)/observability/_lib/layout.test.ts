import { describe, expect, it } from "vitest";

import {
  contentHeight,
  layouts,
  lineBetween,
  LIST_HEIGHT,
  type Place,
  planeId,
  rowY,
  scaleFor,
  type Scrolls,
} from "./layout";

const still: Scrolls = { user: 0, agent: 0, peer: 0, app: 0, intent: 0 };
const place = (column: Place["column"], index: number): Place => ({ column, y: rowY(index) });

describe("the plane's layout", () => {
  it("stacks 64 px cards 14 px apart, ten to a list", () => {
    expect([rowY(0), rowY(1)]).toEqual([40, 118]);
    expect(LIST_HEIGHT).toBe(782);
    expect(contentHeight(0)).toBe(0);
  });

  it("goes from the right edge of a card to the left edge of the next, at their middles", () => {
    const line = lineBetween(layouts.user, place("user", 0), place("agent", 2), still);
    expect(line.d).toBe("M214 96 C261 96 261 252 308 252");
    expect(line).toMatchObject({ x: 261, y: 174, isInView: true });
    expect(lineBetween(layouts.app, place("app", 0), place("agent", 0), still).d).toMatch(
      /^M206 96 .* 300 96$/,
    );
  });

  it("follows each column's own scrolling, and stops at the edge of its list", () => {
    const [from, to] = [place("user", 1), place("agent", 2)];
    const line = (scrolls: Partial<Scrolls>) =>
      lineBetween(layouts.user, from, to, { ...still, ...scrolls });
    expect(line({ user: 30 }).d).toBe("M214 144 C261 144 261 252 308 252");
    expect(line({ agent: 500 })).toMatchObject({
      d: "M214 174 C261 174 261 66 308 66",
      isInView: false,
    });
    expect(lineBetween(layouts.user, from, place("agent", 30), still).d).toMatch(/308 828$/);
  });

  it("puts the count of a line past the peers in the last gap", () => {
    const { x } = lineBetween(layouts.user, place("agent", 0), place("app", 0), still);
    expect(x).toBeGreaterThan(layouts.user.spans.peer[1]);
    expect(x).toBeLessThan(layouts.user.spans.app[0]);
  });

  it("shrinks to fit, but not below 55 %", () => {
    expect([scaleFor(3000), scaleFor(1547 * 0.8 + 48), scaleFor(300)]).toEqual([1, 0.8, 0.55]);
  });

  it("tells an agent from the same agent as a peer", () => {
    expect(planeId("agent", "x")).not.toBe(planeId("peer", "x"));
  });
});
