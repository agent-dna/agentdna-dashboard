"use client";

import { useOverlays, type OverlayApi } from "./overlay-context";

export type { ToastOptions } from "./overlay-context";

/**
 * `toast(message, { undo })`, the prototype's `toast(msg, undo)`. The message shows in `.toasts` for
 * 3.2 s, or 6 s with an Undo button. Pass `<span className="muted">· logged</span>` for the grey tail.
 */
export function useToast(): OverlayApi["toast"] {
  return useOverlays().toast;
}
