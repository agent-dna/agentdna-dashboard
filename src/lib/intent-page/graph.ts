import type { AssetIconName } from "@/components/ui/asset-icon";

/*
 * Places the people, agents, apps and resources of an intent on a stage and draws the lines between
 * them. The left 440 px sit under the details panel.
 */
export type NodeKind = "user" | "agent" | "app" | "resource" | "gateway";
export type GraphItem = { key: string; kind: NodeKind; name: string; isIncident: boolean };

type Node = {
  x: number;
  y: number;
  w: number;
  icon: AssetIconName;
  name: string;
  cls: string;
  kind: NodeKind;
};
/** Line, arrowhead, and where its label goes. */
type Edge = [line: string, arrow: string, labelX: number, labelY: number];

const PER_ROW = 4;
const MAX_AGENTS_IN_MIDDLE = 3;

const naturalWidth = (name: string) =>
  Math.max(104, Math.min(208, Math.round(56 + name.length * 6.6)));

/** Where nodes go, and how big they are. */
type Geometry = {
  left: number;
  right: number;
  height: number;
  widthOf: (name: string) => number;
  gap: number;
  middleY: number;
  rowsAbove: readonly number[];
  rowsBelow: readonly number[];
  /** The label of a line between neighbors goes under them, because banners sit on top. */
  labelsBelow: boolean;
};

/** The small nodes of `public/prototype`. */
export const pillGeometry: Geometry = {
  left: 440,
  right: 1120,
  height: 40,
  widthOf: naturalWidth,
  gap: 48,
  middleY: 460,
  rowsAbove: [280, 200, 120],
  rowsBelow: [620, 700],
  labelsBelow: false,
};

/** The cards of the Next.js intent page. */
export const cardGeometry: Geometry = {
  left: 440,
  right: 2124,
  height: 80,
  widthOf: () => 292,
  gap: 56,
  middleY: 470,
  rowsAbove: [240, 90, -60],
  rowsBelow: [680, 830],
  labelsBelow: true,
};

function iconOf({ kind, name, isIncident }: GraphItem): AssetIconName {
  if (kind === "user") return "user";
  if (kind === "agent") return "bot14";
  if (kind === "app" || kind === "gateway") return isIncident ? "app14" : "app14b";
  return /localhost|\.internal|^\d+\.\d+|:\d+$/.test(name) ? "server14" : "globe14";
}

/**
 * `links` are the pairs that talk to each other, as keys. Items that don't fit share one
 * "N more" node, so every key has a place in `positionOf`.
 */
export function layOut(
  items: readonly GraphItem[],
  links: readonly (readonly [string, string])[],
  geometry: Geometry = pillGeometry,
) {
  const { left: LEFT, right: RIGHT } = geometry;
  const nodes: Record<string, Node> = {};
  const positionOf = new Map<string, string>();

  const placeRow = (row: readonly GraphItem[], y: number, center: number) => {
    const available = RIGHT - LEFT;
    let gap = geometry.gap;
    let widths = row.map((item) => geometry.widthOf(item.name));
    const total = () => widths.reduce((sum, width) => sum + width, 0) + gap * (row.length - 1);
    if (total() > available) {
      gap = 26;
      const share = Math.floor((available - gap * (row.length - 1)) / row.length);
      widths = widths.map((width) => Math.min(width, share));
    }
    let x = Math.round(Math.max(LEFT, Math.min(RIGHT - total(), center - total() / 2)));
    row.forEach((item, index) => {
      const w = widths[index]!;
      const isDark = item.kind === "agent";
      const cls = item.isIncident ? "i-red" : isDark ? "dark" : "";
      nodes[item.key] = { x, y, w, icon: iconOf(item), name: item.name, cls, kind: item.kind };
      positionOf.set(item.key, item.key);
      x += w + gap;
    });
  };

  const placeRows = (group: readonly GraphItem[], ys: readonly number[], center: number) => {
    const capacity = ys.length * PER_ROW;
    let shown = group;
    if (group.length > capacity) {
      const rest = group.slice(capacity - 1);
      const key = `more-${ys[0]}`;
      shown = [
        ...group.slice(0, capacity - 1),
        { key, kind: rest[0]!.kind, name: `${rest.length} more`, isIncident: false },
      ];
      for (const item of rest) positionOf.set(item.key, key);
    }
    ys.forEach((y, index) => {
      const row = shown.slice(index * PER_ROW, (index + 1) * PER_ROW);
      if (row.length > 0) placeRow(row, y, center);
    });
  };

  const centerOf = (key: string | undefined) => {
    const node = key === undefined ? undefined : nodes[key];
    return node ? node.x + node.w / 2 : (LEFT + RIGHT) / 2;
  };

  // The app that calls the resources, usually the gateway, sits at the end of the middle row.
  const resources = items.filter((item) => item.kind === "resource");
  const apps = items.filter((item) => item.kind === "app");
  const isResource = (key: string) => resources.some((item) => item.key === key);
  const hub = apps.find((app) => links.some(([a, b]) => a === app.key && isResource(b))) ?? apps[0];
  const agents = items.filter((item) => item.kind === "agent");
  // The ADNA Gateway comes after the app in front of it, so there is room for one agent less.
  const gateway = items.find((item) => item.kind === "gateway");
  const agentsInMiddle = gateway && hub ? MAX_AGENTS_IN_MIDDLE - 1 : MAX_AGENTS_IN_MIDDLE;
  const middleAgents = agents.slice(0, agentsInMiddle);

  placeRow(
    [
      ...items.filter((item) => item.kind === "user").slice(0, 1),
      ...middleAgents,
      ...(hub ? [hub] : []),
      ...(gateway ? [gateway] : []),
    ],
    geometry.middleY,
    (LEFT + RIGHT) / 2,
  );
  placeRows(resources, geometry.rowsAbove, centerOf(hub?.key));
  placeRows(
    [...agents.slice(agentsInMiddle), ...apps.filter((app) => app !== hub)],
    geometry.rowsBelow,
    centerOf(middleAgents.at(-1)?.key),
  );

  const edges: Record<string, Edge> = {};
  for (const [from, to] of links) {
    const a = positionOf.get(from);
    const b = positionOf.get(to);
    if (a !== undefined && b !== undefined)
      edges[edgeKey(a, b)] ??= drawEdge(nodes, a, b, geometry);
  }
  return { nodes, edges, positionOf, hub: (gateway ?? hub)?.key };
}

export const edgeKey = (from: string, to: string) => `${from}>${to}`;

function drawEdge(
  nodes: Record<string, Node>,
  from: string,
  to: string,
  { height: NODE_HEIGHT, right: RIGHT, labelsBelow }: Geometry,
): Edge {
  const a = nodes[from]!;
  const b = nodes[to]!;
  const right = a.x + a.w;

  if (from === to) {
    const y = a.y + NODE_HEIGHT / 2 - 10;
    return [
      `M${right} ${y}C${right + 32} ${y} ${right + 32} ${y + 22} ${right} ${y + 22}`,
      `M${right + 8} ${y + 18}L${right + 2} ${y + 22}L${right + 8} ${y + 26}`,
      labelsBelow ? a.x + a.w / 2 : Math.min(right + 54, RIGHT),
      labelsBelow ? a.y + NODE_HEIGHT + 18 : a.y - 16,
    ];
  }

  const aCenter = Math.round(a.x + a.w / 2);
  const bCenter = Math.round(b.x + b.w / 2);

  if (a.y === b.y) {
    const goesRight = b.x > a.x;
    const between = Object.values(nodes).some(
      (node) => node.y === a.y && node.x > Math.min(a.x, b.x) && node.x < Math.max(a.x, b.x),
    );
    if (between) {
      // Go around the nodes in between: above to the right, below to the left.
      const start = goesRight ? a.y : a.y + NODE_HEIGHT;
      const bend = goesRight ? a.y - 48 : a.y + NODE_HEIGHT + 48;
      const end = goesRight ? a.y - 6 : a.y + NODE_HEIGHT + 6;
      const tail = goesRight ? end - 6 : end + 6;
      return [
        `M${aCenter} ${start}C${aCenter} ${bend} ${bCenter} ${bend} ${bCenter} ${end}`,
        `M${bCenter - 4} ${tail}L${bCenter} ${end}L${bCenter + 4} ${tail}`,
        Math.round((aCenter + bCenter) / 2),
        goesRight ? a.y - 36 : a.y + NODE_HEIGHT + 36,
      ];
    }
    const y = a.y + NODE_HEIGHT / 2 + (goesRight ? -8 : 8);
    const start = goesRight ? right : a.x;
    const end = goesRight ? b.x - 4 : b.x + b.w + 4;
    const tail = goesRight ? end - 6 : end + 6;
    return [
      `M${start} ${y}H${end}`,
      `M${tail} ${y - 4}L${end} ${y}L${tail} ${y + 4}`,
      Math.round((start + end) / 2),
      goesRight && !labelsBelow ? a.y - 18 : a.y + NODE_HEIGHT + 18,
    ];
  }

  // Between rows. The two directions are drawn side by side.
  const goesDown = b.y > a.y;
  const shift = goesDown ? -6 : 6;
  const x1 = aCenter + shift;
  const x2 = bCenter + shift;
  const start = goesDown ? a.y + NODE_HEIGHT : a.y;
  const end = goesDown ? b.y - 4 : b.y + NODE_HEIGHT + 2;
  const bend = Math.round((start + end) / 2) + shift;
  const tail = goesDown ? end - 6 : end + 6;
  return [
    Math.abs(x1 - x2) < 2 ? `M${x1} ${start}V${end}` : `M${x1} ${start}V${bend}H${x2}V${end}`,
    `M${x2 - 4} ${tail}L${x2} ${end}L${x2 + 4} ${tail}`,
    Math.round((x1 + x2) / 2),
    bend,
  ];
}
