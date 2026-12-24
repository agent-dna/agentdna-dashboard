import { describe, expect, it } from "vitest";

import { ESCAPE_ORDER, topmostLayer, type OverlayKind, type OverlayLayer } from "./overlay-stack";

const layer = (): OverlayLayer => ({ close: () => {} });

describe("topmostLayer", () => {
  it("follows the prototype's Escape order", () => {
    expect(ESCAPE_ORDER).toEqual(["dialog", "popover", "palette", "drawer", "sheet"]);
  });

  it("returns nothing when no overlay is open", () => {
    expect(topmostLayer(new Map())).toBeUndefined();
    expect(topmostLayer(new Map([["dialog", []]]))).toBeUndefined();
  });

  it("picks the dialog over a popover, drawer and sheet", () => {
    const dialog = layer();
    const layers = new Map<OverlayKind, OverlayLayer[]>([
      ["sheet", [layer()]],
      ["drawer", [layer()]],
      ["popover", [layer()]],
      ["dialog", [dialog]],
    ]);
    expect(topmostLayer(layers)).toBe(dialog);
  });

  it("picks the drawer over the sheet under it", () => {
    const drawer = layer();
    expect(
      topmostLayer(
        new Map<OverlayKind, OverlayLayer[]>([
          ["sheet", [layer()]],
          ["drawer", [drawer]],
        ]),
      ),
    ).toBe(drawer);
  });

  it("picks the newest layer of a kind", () => {
    const newer = layer();
    expect(topmostLayer(new Map([["popover", [layer(), newer]]]))).toBe(newer);
  });
});
