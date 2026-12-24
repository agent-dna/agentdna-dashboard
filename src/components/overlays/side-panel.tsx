"use client";

import { type KeyboardEvent, type ReactNode, useEffect, useRef } from "react";
import { createPortal } from "react-dom";

import { IconButton } from "@/components/ui/button";

import { useOverlayLayer } from "./overlay-context";

export type SidePanelProps = {
  /** Accessible name. */
  label: string;
  /** Before the title, e.g. an app's logo. */
  logo?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Buttons at the bottom. Put `<span className="sp" />` between the left and right ones. */
  footer?: ReactNode;
  onClose: () => void;
  children: ReactNode;
};

const FOCUSABLE =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]';

/** The panel that slides over the right of the page. Render it while it is open. */
export function SidePanel({
  label,
  logo,
  title,
  subtitle,
  footer,
  onClose,
  children,
}: SidePanelProps) {
  const ref = useRef<HTMLElement>(null);
  useOverlayLayer("drawer", onClose);

  // Focus moves in when it opens, and back to where it was when it closes.
  useEffect(() => {
    const previous = document.activeElement;
    ref.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, []);

  const keepFocusInside = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Tab") return;
    const items = [...event.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const edge = event.shiftKey ? items[0] : items.at(-1);
    if (document.activeElement !== edge) return;
    event.preventDefault();
    (event.shiftKey ? items.at(-1) : items[0])?.focus();
  };

  return createPortal(
    <div className="ag-drawer-wrap ag-main">
      <div className="ag-scrim" onClick={onClose} />
      <aside
        ref={ref}
        className="ag-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onKeyDown={keepFocusInside}
      >
        <div className="dhd">
          {logo}
          <div className="tt">
            <b>{title}</b>
            {subtitle ? <span>{subtitle}</span> : null}
          </div>
          <IconButton icon="x" label="Close" variant="ghost" onClick={onClose} />
        </div>
        <div className="dbd">{children}</div>
        {footer ? <div className="dft">{footer}</div> : null}
      </aside>
    </div>,
    document.body,
  );
}
