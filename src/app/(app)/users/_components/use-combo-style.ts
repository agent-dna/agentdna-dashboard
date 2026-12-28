import { useSyncExternalStore } from "react";

export const comboStyles = ["Quadrants", "Matrix", "List", "Flow", "Hubs", "Cards"] as const;
export type ComboStyle = (typeof comboStyles)[number];

const KEY = "adna.user.combos";
const listeners = new Set<() => void>();
let chosen: ComboStyle | undefined;

function read(): ComboStyle {
  if (chosen) return chosen;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    // Storage is blocked: the default applies.
  }
  chosen = comboStyles.find((style) => style === saved) ?? comboStyles[0];
  return chosen;
}

function choose(style: ComboStyle) {
  chosen = style;
  try {
    localStorage.setItem(KEY, style);
  } catch {
    // It still applies until the page is closed.
  }
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** The style of the combinations chart, remembered per browser. */
export const useComboStyle = () =>
  [useSyncExternalStore(subscribe, read, () => comboStyles[0]), choose] as const;
