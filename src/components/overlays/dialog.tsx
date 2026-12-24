"use client";

import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { Button } from "@/components/ui/button";

import { useOverlayLayer, type ConfirmOptions } from "./overlay-context";
import { Scrim } from "./scrim";

/** The prototype's z-index for the dialog's scrim (`confirmDialog`); `.dialog` itself is 95 in `styles.css`. */
const DIALOG_SCRIM_Z = 94;

export type DialogProps = {
  /** Id of the element that names the dialog (its heading). */
  labelledBy: string;
  /** Id of the element that describes it. */
  describedBy?: string;
  /** Scrim click and Escape. */
  onClose: () => void;
  onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void;
  children: ReactNode;
};

/**
 * `.scrim` + `.dialog[role=alertdialog]`, appended to `<body>` like the prototype's `confirmDialog`.
 * Clicking the scrim closes it; so does Escape, which closes the dialog before any other overlay.
 */
export function Dialog({ labelledBy, describedBy, onClose, onKeyDown, children }: DialogProps) {
  useOverlayLayer("dialog", onClose);
  return createPortal(
    <>
      <Scrim zIndex={DIALOG_SCRIM_Z} onClick={onClose} />
      <div
        className="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        onKeyDown={onKeyDown}
      >
        {children}
      </div>
    </>,
    document.body,
  );
}

export type ConfirmDialogProps = ConfirmOptions & {
  /** `true` from the action button, `false` from Cancel, the scrim or Escape. */
  onResult: (confirmed: boolean) => void;
};

/**
 * The prototype's confirm dialog: heading, sentence, Cancel and the action button, which gets focus.
 * Tab stays on the two buttons; focus goes back where it was when the dialog closes.
 */
export function ConfirmDialog({ title, body, action, destructive, onResult }: ConfirmDialogProps) {
  const titleId = useId();
  const bodyId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const okRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previous = document.activeElement;
    okRef.current?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);

  function keepFocusInside(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab") return;
    const first = cancelRef.current;
    const last = okRef.current;
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <Dialog
      labelledBy={titleId}
      describedBy={bodyId}
      onClose={() => onResult(false)}
      onKeyDown={keepFocusInside}
    >
      <h2 id={titleId}>{title}</h2>
      <p id={bodyId}>{body}</p>
      <div className="row">
        <Button ref={cancelRef} onClick={() => onResult(false)}>
          Cancel
        </Button>
        <Button
          ref={okRef}
          variant={destructive ? "destructive" : "primary"}
          onClick={() => onResult(true)}
        >
          {action}
        </Button>
      </div>
    </Dialog>
  );
}
