import type { Role, StartFrom } from "./graph";

/*
 * Where everything is on the interaction plane. The canvas has a fixed size and is scaled as a whole,
 * so cards, lines and counts share one coordinate space and nothing has to be measured.
 */
export type Column = Role | "intent";

export const PLANE_WIDTH = 1547;
/** The lists start below the column titles. */
export const LIST_TOP = 56;
/** Room on both sides of the cards inside a list, so the ring of a picked card isn't cut off. */
export const LIST_GUTTER = 8;
export const ROW_HEIGHT = 64;
const ROW_PITCH = ROW_HEIGHT + 14;
const LIST_PADDING = 8;
/** Lines of a card that is scrolled away stay this far inside the list. */
const EDGE_INSET = 10;

/** Middle of a card, from the top of its list's content. */
export const rowY = (index: number) => LIST_PADDING + index * ROW_PITCH + ROW_HEIGHT / 2;
export const contentHeight = (rows: number) =>
  rows > 0 ? LIST_PADDING * 2 + rows * ROW_PITCH - (ROW_PITCH - ROW_HEIGHT) : 0;
/** Ten cards. */
export const LIST_HEIGHT = contentHeight(10);
export const PLANE_HEIGHT = LIST_TOP + LIST_HEIGHT + 8;

export const scaleFor = (wrapWidth: number) =>
  Math.max(0.55, Math.min(1, (wrapWidth - 48) / PLANE_WIDTH));

export type Span = readonly [left: number, right: number];
export type Layout = { order: readonly Column[]; spans: Record<Column, Span> };

const widths: Record<Column, number> = { user: 214, agent: 218, peer: 218, app: 206, intent: 315 };
const layout = (order: readonly Column[], lefts: readonly number[]): Layout => {
  const spanOf = (column: Column): Span => {
    const left = lefts[order.indexOf(column)]!;
    return [left, left + widths[column]];
  };
  return {
    order,
    spans: {
      user: spanOf("user"),
      agent: spanOf("agent"),
      peer: spanOf("peer"),
      app: spanOf("app"),
      intent: spanOf("intent"),
    },
  };
};
export const layouts: Record<StartFrom, Layout> = {
  user: layout(["user", "agent", "peer", "app", "intent"], [0, 308, 620, 932, 1232]),
  app: layout(["app", "agent", "peer", "user", "intent"], [0, 300, 612, 924, 1232]),
};

/** An agent can stand in two columns, so a card's ID starts with its column. */
export type PlaneId = `${"u" | "a" | "r" | "p" | "i"}:${string}`;
const prefixes = { user: "u", agent: "a", peer: "r", app: "p", intent: "i" } as const;
export const planeId = (column: Column, id: string): PlaneId => `${prefixes[column]}:${id}`;

export type Place = { column: Column; y: number };
/** How far each column is scrolled. */
export type Scrolls = Record<Column, number>;

export const isInView = ({ column, y }: Place, scrolls: Scrolls) => {
  const top = y - scrolls[column];
  return top > 0 && top < LIST_HEIGHT;
};

/** Middle of a card on the canvas. Scrolled away, it counts as being at the edge of its list. */
export const canvasY = ({ column, y }: Place, scrolls: Scrolls) =>
  Math.max(
    LIST_TOP + EDGE_INSET,
    Math.min(LIST_TOP + LIST_HEIGHT - EDGE_INSET, LIST_TOP + y - scrolls[column]),
  );

/** The line from the right edge of one card to the left edge of another, and where its count goes. */
export function lineBetween({ order, spans }: Layout, from: Place, to: Place, scrolls: Scrolls) {
  const x1 = spans[from.column][1];
  const x2 = spans[to.column][0];
  const y1 = canvasY(from, scrolls);
  const y2 = canvasY(to, scrolls);
  const middle = (x1 + x2) / 2;

  // A line past another column has its count in the last gap, so it isn't on a card. Lines to peers
  // all leave one card, so theirs are nearer to the peers, where the lines are apart.
  const isLong = order.indexOf(to.column) - order.indexOf(from.column) > 1;
  const t = isLong ? 0.85 : from.column === "agent" && to.column === "peer" ? 0.62 : 0.5;
  const at = (a: number, b: number, c: number, d: number) =>
    (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * c + t ** 3 * d;

  return {
    d: `M${x1} ${y1} C${middle} ${y1} ${middle} ${y2} ${x2} ${y2}`,
    x: at(x1, middle, middle, x2),
    y: at(y1, y1, y2, y2),
    isInView: isInView(from, scrolls) && isInView(to, scrolls),
  };
}
