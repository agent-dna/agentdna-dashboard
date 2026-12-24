"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { useHydrated } from "@/lib/use-hydrated";

import { ConfirmDialog } from "./dialog";
import {
  OverlayContext,
  type ConfirmOptions,
  type OverlayApi,
  type ToastOptions,
} from "./overlay-context";
import { topmostLayer, type OverlayKind, type OverlayLayer } from "./overlay-stack";

/** How long a toast stays, as in the prototype's `toast()`. */
export const TOAST_MS = 3200;
export const TOAST_UNDO_MS = 6000;

type Toast = { id: number; message: ReactNode; undo?: () => void };
type OpenConfirm = { id: number; options: ConfirmOptions };

/**
 * The overlay host (`app.js` toasts, `confirmDialog`, scrims). Holds the toasts and the confirm dialog,
 * renders them into `<body>`, and keeps the Escape order of every open overlay.
 */
export function OverlayProvider({ children }: { children: ReactNode }) {
  const hydrated = useHydrated();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dialog, setDialog] = useState<OpenConfirm | null>(null);

  const nextId = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const settleConfirm = useRef<((confirmed: boolean) => void) | null>(null);
  const layers = useRef(new Map<OverlayKind, OverlayLayer[]>());

  const dismissToast = useCallback((id: number) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (message: ReactNode, options?: ToastOptions) => {
      const id = ++nextId.current;
      const undo = options?.undo;
      // Undo restores what was there before its own change, so it must not outlive a newer change.
      setToasts((list) => [...(undo ? [] : list), { id, message, undo }]);
      timers.current.set(
        id,
        setTimeout(() => dismissToast(id), undo ? TOAST_UNDO_MS : TOAST_MS),
      );
    },
    [dismissToast],
  );

  const undoToast = useCallback(
    (t: Toast) => {
      t.undo?.();
      dismissToast(t.id);
      toast("Undone");
    },
    [dismissToast, toast],
  );

  const settle = useCallback((confirmed: boolean) => {
    const resolve = settleConfirm.current;
    settleConfirm.current = null;
    setDialog(null);
    resolve?.(confirmed);
  }, []);

  const confirm = useCallback((options: ConfirmOptions) => {
    // Like the prototype, a new dialog replaces an open one; the replaced one counts as cancelled.
    settleConfirm.current?.(false);
    return new Promise<boolean>((resolve) => {
      settleConfirm.current = resolve;
      setDialog({ id: ++nextId.current, options });
    });
  }, []);

  const registerLayer = useCallback((kind: OverlayKind, close: () => void) => {
    const layer: OverlayLayer = { close };
    layers.current.set(kind, [...(layers.current.get(kind) ?? []), layer]);
    return () => {
      layers.current.set(
        kind,
        (layers.current.get(kind) ?? []).filter((l) => l !== layer),
      );
    };
  }, []);

  const closeTopmost = useCallback(() => {
    const layer = topmostLayer(layers.current);
    layer?.close();
    return layer !== undefined;
  }, []);

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of pending.values()) clearTimeout(timer);
      pending.clear();
    };
  }, []);

  const api = useMemo<OverlayApi>(
    () => ({ toast, confirm, registerLayer, closeTopmost }),
    [toast, confirm, registerLayer, closeTopmost],
  );

  return (
    <OverlayContext value={api}>
      {children}
      {hydrated
        ? createPortal(
            <div className="toasts" aria-live="polite">
              {toasts.map((t) => (
                <div key={t.id} className="toast">
                  <span>{t.message}</span>
                  {t.undo ? (
                    <button type="button" onClick={() => undoToast(t)}>
                      Undo
                    </button>
                  ) : null}
                </div>
              ))}
            </div>,
            document.body,
          )
        : null}
      {dialog ? <ConfirmDialog key={dialog.id} {...dialog.options} onResult={settle} /> : null}
    </OverlayContext>
  );
}
