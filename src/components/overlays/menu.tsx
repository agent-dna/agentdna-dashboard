"use client";

import {
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

import { useOverlayLayer } from "./overlay-context";

const EDGE = 8;
const GAP = 6;

/** What a menu opens next to: an element, or the pointer's position. */
export type MenuAnchor = HTMLElement | { x: number; y: number };

export type MenuProps = {
  label: string;
  anchor: MenuAnchor;
  align?: "left" | "right";
  width?: number;
  className?: string;
  onClose: () => void;
  children: ReactNode;
};

const boxOf = (anchor: MenuAnchor) => {
  if (anchor instanceof HTMLElement) return anchor.getBoundingClientRect();
  return { left: anchor.x, right: anchor.x, top: anchor.y, bottom: anchor.y - GAP };
};

/** Small menu next to `anchor`. ↑ ↓ move between its items; Escape or a click outside closes it. */
export function Menu({
  label,
  anchor,
  align = "left",
  width,
  className,
  onClose,
  children,
}: MenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const dismiss = useEffectEvent(onClose);
  useOverlayLayer("popover", onClose);

  useLayoutEffect(() => {
    const menu = ref.current;
    if (!menu) return;
    const box = boxOf(anchor);
    const left = align === "right" ? box.right - menu.offsetWidth : box.left;
    const below = box.bottom + GAP;
    const fitsBelow = below + menu.offsetHeight <= window.innerHeight - EDGE;
    const top = fitsBelow ? below : Math.max(EDGE, box.top - menu.offsetHeight - GAP);
    menu.style.left = `${Math.max(EDGE, Math.min(window.innerWidth - menu.offsetWidth - EDGE, left))}px`;
    menu.style.top = `${top}px`;
  }, [anchor, align]);

  useEffect(() => {
    const menu = ref.current;
    const previous = document.activeElement;
    menu?.querySelector<HTMLElement>("input, button")?.focus({ preventScroll: true });

    const onPointerDown = ({ target }: PointerEvent) => {
      if (!(target instanceof Node) || menu?.contains(target)) return;
      // The button that opened the menu closes it itself.
      if (anchor instanceof HTMLElement && anchor.contains(target)) return;
      dismiss();
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      if (menu?.contains(document.activeElement) || document.activeElement === document.body) {
        if (previous instanceof HTMLElement) previous.focus({ preventScroll: true });
      }
    };
  }, [anchor]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step || (event.target instanceof HTMLInputElement && event.target.type === "date")) return;
    event.preventDefault();
    const items = [...event.currentTarget.querySelectorAll<HTMLElement>("input, button")];
    const current = items.findIndex((item) => item === document.activeElement);
    items[(current + step + items.length) % items.length]?.focus();
  };

  return createPortal(
    <div
      ref={ref}
      role="dialog"
      aria-label={label}
      className={cn("pop", className)}
      style={{ width }}
      onKeyDown={onKeyDown}
    >
      {children}
    </div>,
    document.body,
  );
}

export type MenuButtonProps = Omit<ComponentProps<"button">, "content" | "onClick"> &
  Pick<MenuProps, "align" | "width"> & {
    /** Name of the menu. */
    menuLabel: string;
    menuClassName?: string;
    /** What the menu shows. Call `close` after a choice. */
    content: (close: () => void) => ReactNode;
  };

/** A button that opens a `Menu` under itself. */
export function MenuButton({
  menuLabel,
  menuClassName,
  align,
  width,
  content,
  ...props
}: MenuButtonProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const close = () => setAnchor(null);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={anchor !== null}
        onClick={({ currentTarget }) => setAnchor(anchor ? null : currentTarget)}
        {...props}
      />
      {anchor ? (
        <Menu
          label={menuLabel}
          anchor={anchor}
          align={align}
          width={width}
          className={menuClassName}
          onClose={close}
        >
          {content(close)}
        </Menu>
      ) : null}
    </>
  );
}

/** The tick at the end of the chosen item. */
export function MenuCheck() {
  return (
    <span className="check">
      <Icon name="check" />
    </span>
  );
}
