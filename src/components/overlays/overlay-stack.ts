/**
 * Overlays that Escape closes, in the prototype's order (`app.js` keydown handler): the first kind in this
 * list that has an open layer is closed first.
 */
export const ESCAPE_ORDER = ["dialog", "popover", "palette", "drawer", "sheet"] as const;

export type OverlayKind = (typeof ESCAPE_ORDER)[number];

export type OverlayLayer = { close: () => void };

/** Open layers by kind. The last layer of a kind is the most recently opened one. */
export type OverlayLayers = ReadonlyMap<OverlayKind, readonly OverlayLayer[]>;

/** The layer Escape should close: the newest one of the first kind in `ESCAPE_ORDER` that is open. */
export function topmostLayer(layers: OverlayLayers): OverlayLayer | undefined {
  for (const kind of ESCAPE_ORDER) {
    const open = layers.get(kind);
    if (open && open.length > 0) return open[open.length - 1];
  }
  return undefined;
}
