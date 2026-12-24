"use client";

import { createContext, useContext, useEffect, useEffectEvent, type ReactNode } from "react";

import type { OverlayKind } from "./overlay-stack";

export type ToastOptions = {
  /** Shows an Undo button and keeps the toast for 6 s. Clicking Undo runs it and toasts "Undone". */
  undo?: () => void;
};

export type ConfirmOptions = {
  /** The dialog's heading, e.g. "Resolve INC-48216?". */
  title: string;
  /** The sentence under the heading. Inline content only: it renders inside a `<p>`. */
  body: ReactNode;
  /** Label of the button that confirms, e.g. "Resolve incident". */
  action: string;
  /** Red `.destructive` action button instead of the blue `.primary` one. */
  destructive?: boolean;
};

export type OverlayApi = {
  toast: (message: ReactNode, options?: ToastOptions) => void;
  /** Opens the confirm dialog. Resolves `true` on the action button, `false` on Cancel, scrim or Escape. */
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  /** Adds an open overlay to the Escape order. Returns the function that removes it. */
  registerLayer: (kind: OverlayKind, close: () => void) => () => void;
  /** Closes the overlay Escape should close. `false` when none is open. */
  closeTopmost: () => boolean;
};

export const OverlayContext = createContext<OverlayApi | null>(null);

/** The overlay host's API. Throws outside `OverlayProvider`, which `(app)/layout.tsx` mounts. */
export function useOverlays(): OverlayApi {
  const api = useContext(OverlayContext);
  if (!api) throw new Error("useOverlays must be used inside <OverlayProvider>");
  return api;
}

/**
 * Puts an overlay in the Escape order while `open` is true, so the global Escape handler closes it
 * in the prototype's order (dialog → popover → palette → drawer → sheet).
 */
export function useOverlayLayer(kind: OverlayKind, onClose: () => void, open = true) {
  const { registerLayer } = useOverlays();
  const close = useEffectEvent(onClose);
  useEffect(() => {
    if (!open) return;
    return registerLayer(kind, () => close());
  }, [registerLayer, kind, open]);
}
