import { useSyncExternalStore } from "react";
import { z } from "zod";

import { mergeOrder } from "@/lib/merge-order";

const STORAGE_KEY = "adna.intents.view";

/** The layouts, in the order V cycles through them. */
export const layoutNames = {
  apps: "Apps first",
  code: "Code first",
  classic: "Classic",
} as const;

const layouts = ["apps", "code", "classic"] as const;

/** Columns the viewer can move, in each layout's default order. "View" always comes last. */
export const defaultOrders = {
  apps: ["apps", "prompt", "n", "result", "code", "agents", "by", "time"],
  code: ["code", "prompt", "n", "result", "apps", "agents", "by", "time"],
} as const;

export type MovableColumn = (typeof defaultOrders)["apps"][number];

const hideableColumn = z.enum(["prompt", "n", "result", "code", "by", "time"]);
const orderSchema = z.array(z.enum(defaultOrders.apps)).catch([]);

const viewSchema = z.object({
  layout: z.enum(layouts).catch("apps"),
  density: z.enum(["comfortable", "compact"]).catch("comfortable"),
  /** Columns the viewer turned off. Apps and Agents always show. */
  hidden: z.array(hideableColumn).catch([]),
  /** The order the viewer dragged the columns into, per layout. Empty is the default order. */
  orders: z.object({ apps: orderSchema, code: orderSchema }).catch({ apps: [], code: [] }),
});

export type TableView = z.infer<typeof viewSchema>;
export type HideableColumn = TableView["hidden"][number];

export const isHideable = (id: string): id is HideableColumn =>
  hideableColumn.safeParse(id).success;

export const defaultView: TableView = {
  layout: "apps",
  density: "comfortable",
  hidden: [],
  orders: { apps: [], code: [] },
};

let current: TableView | undefined;
const listeners = new Set<() => void>();

function read(): TableView {
  if (current) return current;
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    current = saved ? viewSchema.parse(saved) : defaultView;
  } catch {
    current = defaultView;
  }
  return current;
}

export function setTableView(change: Partial<TableView>) {
  current = { ...read(), ...change };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Storage is full or blocked: the view still applies until the page is closed.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Every column that can move, in the viewer's order, hidden ones included. Classic has fixed columns. */
export function getColumnOrder({ layout, orders }: TableView): MovableColumn[] {
  if (layout === "classic") return [];
  return mergeOrder<MovableColumn>(defaultOrders[layout], orders[layout]);
}

/** Saves the order of the visible columns. Hidden ones keep their place next to their neighbor. */
export function setColumnOrder(visible: readonly MovableColumn[]) {
  const view = read();
  if (view.layout === "classic") return;
  setTableView({
    orders: { ...view.orders, [view.layout]: mergeOrder(getColumnOrder(view), visible) },
  });
}

export function hideColumn(id: HideableColumn) {
  setTableView({ hidden: [...new Set([...read().hidden, id])] });
}

export function showColumn(id: HideableColumn) {
  setTableView({ hidden: read().hidden.filter((column) => column !== id) });
}

/** Switches to the next layout and returns it. */
export function cycleLayout() {
  const next = layouts[(layouts.indexOf(read().layout) + 1) % layouts.length] ?? "apps";
  setTableView({ layout: next });
  return next;
}

/** Layout, row height, column order and hidden columns, remembered per browser. */
export function useTableView() {
  return useSyncExternalStore(subscribe, read, () => defaultView);
}
