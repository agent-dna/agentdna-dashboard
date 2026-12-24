"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

import { useHydrated } from "@/lib/use-hydrated";
import { cn } from "@/lib/utils";

const EDGE = 8;
const DELAY = 350;
/** Sliding from one tooltip to a neighbour within this time shows the next one at once. */
const GRACE = 250;

type Target = Element | { x: number; y: number };
type Tooltip = { content: ReactNode; target: Target };

type TooltipApi = {
  /** Shows a tooltip above an element, or next to the pointer. */
  show: (content: ReactNode, target: Target) => void;
  hide: () => void;
};

const TooltipContext = createContext<TooltipApi | null>(null);

/** For tooltips with more than text. Plain text needs no hook: set `title` on the element. */
export function useTooltip(): TooltipApi {
  const api = useContext(TooltipContext);
  if (!api) throw new Error("useTooltip must be used inside <TooltipProvider>");
  return api;
}

/**
 * Draws every tooltip, including those from a plain `title` attribute, so none use the browser's own
 * slow grey box.
 */
export function TooltipProvider({ children }: { children: ReactNode }) {
  const hydrated = useHydrated();
  const ref = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<Tooltip | null>(null);

  const show = useCallback((content: ReactNode, target: Target) => {
    setTooltip({ content, target });
  }, []);
  const hide = useCallback(() => setTooltip(null), []);
  const api = useMemo(() => ({ show, hide }), [show, hide]);

  useTitleTooltips(show, hide);

  useLayoutEffect(() => {
    const box = ref.current;
    if (!box || !tooltip) return;
    const { target } = tooltip;
    let left: number;
    let top: number;
    if (target instanceof Element) {
      const anchor = target.getBoundingClientRect();
      left = anchor.left + anchor.width / 2 - box.offsetWidth / 2;
      top = anchor.top - box.offsetHeight - 8;
      if (top < EDGE) top = anchor.bottom + 8;
    } else {
      left = target.x + 14;
      top = Math.max(EDGE, target.y - box.offsetHeight - 10);
    }
    const maxLeft = window.innerWidth - box.offsetWidth - EDGE;
    box.style.left = `${Math.max(EDGE, Math.min(maxLeft, left))}px`;
    box.style.top = `${top}px`;
  }, [tooltip]);

  return (
    <TooltipContext value={api}>
      {children}
      {hydrated
        ? createPortal(
            <div ref={ref} className={cn("tip", tooltip && "show")} role="tooltip">
              {tooltip?.content}
            </div>,
            document.body,
          )
        : null}
    </TooltipContext>
  );
}

/** Takes `title` off an element while it is hovered or focused, and shows its text in our tooltip. */
function useTitleTooltips(show: TooltipApi["show"], hide: TooltipApi["hide"]) {
  useEffect(() => {
    let current: { element: Element; title: string } | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let isShown = false;
    let hiddenAt = 0;

    const leave = () => {
      clearTimeout(timer);
      if (!current) return;
      // React may have set a new title in the meantime: that one wins.
      if (!current.element.hasAttribute("title"))
        current.element.setAttribute("title", current.title);
      current = null;
      if (isShown) {
        isShown = false;
        hiddenAt = Date.now();
        hide();
      }
    };

    const enter = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return;
      if (current?.element.contains(target) && !target.closest("[title]")) return;
      leave();
      const element = target.closest("[title]");
      const title = element?.getAttribute("title");
      if (!element || !title) return;
      element.removeAttribute("title");
      current = { element, title };
      if (isAlreadyReadable(element, title)) return;
      timer = setTimeout(
        () => {
          if (!element.isConnected) return;
          isShown = true;
          show(<TitleText text={title} />, element);
        },
        Date.now() - hiddenAt < GRACE ? 0 : DELAY,
      );
    };

    const onPointerOver = (event: PointerEvent) => enter(event.target);
    const onFocusIn = ({ target }: FocusEvent) => {
      if (target instanceof Element && target.matches(":focus-visible")) enter(target);
    };
    const options = { capture: true, passive: true };
    document.addEventListener("pointerover", onPointerOver);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", leave);
    document.addEventListener("pointerdown", leave, options);
    document.addEventListener("scroll", leave, options);
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      leave();
      document.removeEventListener("pointerover", onPointerOver);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", leave);
      document.removeEventListener("pointerdown", leave, options);
      document.removeEventListener("scroll", leave, options);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, [show, hide]);
}

/** A title that only repeats text which is fully visible needs no tooltip. */
function isAlreadyReadable(element: Element, title: string) {
  if (element.textContent.trim() !== title.trim()) return false;
  return ![element, ...element.querySelectorAll("*")].some(
    (node) => node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 2,
  );
}

/** "GRADE: Graph of delegation" and "CBAC · AI check" get a bold first line. */
function TitleText({ text }: { text: string }) {
  const [, heading, rest] =
    text.length < 90 && !/^\d/.test(text) ? (/^(.{2,34}?)(?:: | · )(.+)$/.exec(text) ?? []) : [];
  return (
    <div className="tx">
      {heading ? (
        <>
          <b>{heading}</b>
          {rest?.split(" · ").map((line, index) => (
            <span key={index}>{line.charAt(0).toUpperCase() + line.slice(1)}</span>
          ))}
        </>
      ) : (
        <span className="only">{text}</span>
      )}
    </div>
  );
}
