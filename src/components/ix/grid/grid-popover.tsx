"use client";

import { type ReactNode, useEffect, useEffectEvent, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";

import { useOverlayLayer } from "@/components/overlays/overlay-context";
import { cn } from "@/lib/utils";

const EDGE = 8;
const GAP = 6;
const MARGIN = 14;

/** The buttons popovers hang from, by key. Keep one per table in state: `useState(createAnchors)`. */
export function createAnchors() {
  const elements = new Map<string, HTMLElement>();
  return {
    get: (key: string) => elements.get(key),
    /** Ref callback that registers a button under `key`. */
    register: (key: string) => (element: HTMLElement | null) => {
      if (element) elements.set(key, element);
      return () => void elements.delete(key);
    },
  };
}

export type Anchors = ReturnType<typeof createAnchors>;

export type GridPopoverProps = {
  label: string;
  anchors: Anchors;
  /** Which of the `anchors` it hangs from. */
  anchorKey: string;
  width: number;
  align?: "left" | "right";
  className?: string;
  onClose: () => void;
  children: ReactNode;
};

/** The table's popover. Follows its button on scroll, and opens upwards when there is more room there. */
export function GridPopover({
  label,
  anchors,
  anchorKey,
  width,
  align = "left",
  className,
  onClose,
  children,
}: GridPopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  useOverlayLayer("popover", onClose);

  const place = useEffectEvent(() => {
    const popover = ref.current;
    const anchor = anchors.get(anchorKey);
    if (!popover || !anchor) return;
    const box = anchor.getBoundingClientRect();
    popover.style.maxHeight = "none";
    const height = popover.offsetHeight;
    const below = window.innerHeight - box.bottom - MARGIN;
    const above = box.top - MARGIN;
    const opensUp = height > below && above > below;
    const left = align === "right" ? box.right - width : box.left;
    popover.style.left = `${Math.max(EDGE, Math.min(left, window.innerWidth - width - EDGE))}px`;
    popover.style.top = `${opensUp ? box.top - GAP - Math.min(height, above) : box.bottom + GAP}px`;
    popover.style.maxHeight = `${opensUp ? above : Math.max(160, below)}px`;
  });
  const dismiss = useEffectEvent(onClose);

  // After every render: the contents, or the button's place in the bar, may have changed.
  useLayoutEffect(() => place());

  useEffect(() => {
    const onScroll = (event: Event) => {
      if (event.target instanceof Node && ref.current?.contains(event.target)) return;
      place();
    };
    const onResize = () => place();
    const onPointerDown = ({ target }: PointerEvent) => {
      if (!(target instanceof Node) || ref.current?.contains(target)) return;
      // The button closes its own popover.
      if (anchors.get(anchorKey)?.contains(target)) return;
      dismiss();
    };
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("resize", onResize);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", onResize);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [anchors, anchorKey]);

  return createPortal(
    <div
      ref={ref}
      role="dialog"
      aria-label={label}
      className={cn("in-pop ix-pop nx-pop gx-pop", className)}
      style={{ width }}
    >
      {children}
    </div>,
    document.body,
  );
}
