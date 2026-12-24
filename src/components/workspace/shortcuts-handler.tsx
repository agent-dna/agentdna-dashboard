"use client";

import { useEffect } from "react";

import { useOverlays } from "@/components/overlays/overlay-context";

import { usePalette } from "./command-palette";

/** Keys that work on every page: Escape closes the top overlay, ⌘K, Ctrl K and `/` open the search. */
export function ShortcutsHandler() {
  const { closeTopmost } = useOverlays();
  const { toggle } = usePalette();

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented) return;
      if (event.key === "Escape") {
        if (closeTopmost()) event.preventDefault();
        return;
      }
      const isCommandK = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
      const isSlash =
        event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey && !isTyping(event);
      if (!isCommandK && !isSlash) return;
      event.preventDefault();
      toggle();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [closeTopmost, toggle]);

  return null;
}

/** Whether the key was pressed in a text field, where letters and `/` are text. */
export function isTyping({ target }: KeyboardEvent) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
  );
}
