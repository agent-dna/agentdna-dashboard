"use client";

import { useOverlays, type OverlayApi } from "./overlay-context";

export type { ConfirmOptions } from "./overlay-context";

/**
 * `confirm({ title, body, action, destructive })`, the prototype's `confirmDialog`. Resolves `true` when
 * the action button is clicked, `false` on Cancel, a scrim click or Escape.
 */
export function useConfirm(): OverlayApi["confirm"] {
  return useOverlays().confirm;
}
