import { useMemo, useSyncExternalStore } from "react";
import { z } from "zod";

const viewSchema = z.object({
  density: z.enum(["comfortable", "compact"]).catch("comfortable"),
  /** The order the viewer dragged the columns into. Empty is the default order. */
  order: z.array(z.string()).catch([]),
  /** Columns the viewer turned on or off. The others follow the table's default. */
  columns: z.record(z.string(), z.boolean()).catch({}),
});

export type GridView = z.infer<typeof viewSchema>;

export const defaultGridView: GridView = { density: "comfortable", order: [], columns: {} };

type Store = {
  subscribe: (listener: () => void) => () => void;
  read: () => GridView;
  set: (change: Partial<GridView>) => void;
};

const stores = new Map<string, Store>();

function createStore(storageKey: string): Store {
  let current: GridView | undefined;
  const listeners = new Set<() => void>();

  const read = () => {
    if (current) return current;
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "null");
      current = saved ? viewSchema.parse(saved) : defaultGridView;
    } catch {
      current = defaultGridView;
    }
    return current;
  };

  return {
    read,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    set: (change) => {
      current = { ...read(), ...change };
      try {
        localStorage.setItem(storageKey, JSON.stringify(current));
      } catch {
        // Storage is full or blocked: the view still applies until the page is closed.
      }
      for (const listener of listeners) listener();
    },
  };
}

function getStore(storageKey: string) {
  const store = stores.get(storageKey) ?? createStore(storageKey);
  stores.set(storageKey, store);
  return store;
}

/** Row height, column order and hidden columns of one table, remembered per browser. */
export function useGridView(storageKey: string) {
  const store = useMemo(() => getStore(storageKey), [storageKey]);
  const view = useSyncExternalStore(store.subscribe, store.read, () => defaultGridView);
  return [view, store.set] as const;
}
