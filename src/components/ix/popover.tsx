"use client";

import { type ComponentProps, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { Button } from "@/components/ix/button";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

const EDGE = 8;
const GAP = 6;

export type PopoverButtonProps = Omit<ComponentProps<typeof Button>, "content" | "onClick"> & {
  /** Accessible name of the popover. */
  label: string;
  /** What the popover shows. Call `close` after a choice that should dismiss it. */
  content: (close: () => void) => ReactNode;
  width: number;
  align?: "left" | "right";
  popoverClassName?: string;
};

/** Button that opens a popover under it. Escape or a click outside closes it. */
export function PopoverButton({
  label,
  content,
  width,
  align = "left",
  popoverClassName,
  ...props
}: PopoverButtonProps) {
  const id = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ top: number; left: number }>();
  const isOpen = position !== undefined;

  const close = () => {
    setPosition(undefined);
    buttonRef.current?.focus();
  };

  const toggle = () => {
    const button = buttonRef.current;
    if (isOpen || !button) return close();
    const rect = button.getBoundingClientRect();
    const left = align === "right" ? rect.right - width : rect.left;
    const maxLeft = window.innerWidth - width - EDGE;
    setPosition({ top: rect.bottom + GAP, left: Math.max(EDGE, Math.min(left, maxLeft)) });
  };

  useEffect(() => {
    if (!isOpen) return;
    popoverRef.current?.focus();

    const dismiss = () => setPosition(undefined);
    const onPointerDown = ({ target }: PointerEvent) => {
      if (!(target instanceof Node)) return;
      if (popoverRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      dismiss();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      dismiss();
      buttonRef.current?.focus();
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", dismiss);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", dismiss);
    };
  }, [isOpen]);

  return (
    <>
      <Button
        ref={buttonRef}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={isOpen ? id : undefined}
        onClick={toggle}
        {...props}
      />
      {position
        ? createPortal(
            <div
              ref={popoverRef}
              id={id}
              role="dialog"
              aria-label={label}
              tabIndex={-1}
              className={cn("in-pop ix-pop outline-none", popoverClassName)}
              style={{ ...position, width }}
            >
              <PopoverContent content={content} close={close} />
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

function PopoverContent({
  content,
  close,
}: Pick<PopoverButtonProps, "content"> & { close: () => void }) {
  return content(close);
}

export type PopoverOptionProps = ComponentProps<"button"> & {
  selected: boolean;
  /** `radio` for one of several, `checkbox` for on / off. */
  kind: "radio" | "checkbox";
};

/** Selectable row inside a popover. */
export function PopoverOption({ selected, kind, children, ...props }: PopoverOptionProps) {
  return (
    <button type="button" aria-pressed={selected} {...props}>
      {kind === "radio" ? (
        <span className="ix-rd" />
      ) : (
        <span className="ix-cb">
          <Icon family="ix-i" name="check" />
        </span>
      )}
      {children}
    </button>
  );
}

/** Small grey heading inside a popover. */
export function PopoverHeading({ children }: { children: ReactNode }) {
  return <div className="ph">{children}</div>;
}
