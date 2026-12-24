import {
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";

const EASE = "cubic-bezier(.2, .8, .2, 1)";
/** Movement before a press becomes a drag, so a click on a header still works. */
const DRAG_THRESHOLD = 4;
/** Pulling a column this far down tears it off, so it can be dropped on the bin. */
const TEAR_DISTANCE = 40;
/** How far outside the bin a drop still counts. */
const BIN_MARGIN = 24;
/** Just longer than the CSS transitions that play on drop. */
const DROP_MS = 210;

/**
 * - `slide`: following the pointer sideways
 * - `torn`: pulled off the table, shown as a chip; `bin`: that chip is over the bin
 * - `drop`: easing into its slot; `back`: chip returning to the header; `gone`: chip entering the bin
 */
type Phase = "slide" | "torn" | "bin" | "drop" | "back" | "gone";

type Drag<Id> = {
  id: Id;
  phase: Phase;
  /** The lifted column's outline, relative to the table. */
  ghost: { left: number; width: number; height: number };
  /** The column's header on screen, where the chip starts. */
  chip: { left: number; top: number; height: number };
};

type Options<Id> = {
  columns: readonly { id: Id; pinned?: boolean; hideable?: boolean }[];
  /** Receives the columns that can move, in their new order. Without it nothing can be dragged. */
  onReorder?: (ids: Id[]) => void;
  onHide?: (id: Id) => void;
};

/**
 * Moves a table column by dragging its header or with Alt + ← →, as in the prototype.
 * React renders what the drag looks like; positions are written straight to the elements, because
 * rendering every row on every pointer move would lag behind the pointer.
 */
export function useColumnDrag<Id extends string>({ columns, onReorder, onHide }: Options<Id>) {
  const tableRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const chipRef = useRef<HTMLDivElement>(null);
  const binRef = useRef<HTMLDivElement>(null);
  /** Stops the drag in progress, including its drop animation. */
  const stopRef = useRef<() => void>(undefined);

  const [drag, setDrag] = useState<Drag<Id>>();
  const [settledId, setSettledId] = useState<Id>();
  const [binLeft, setBinLeft] = useState(0);

  useEffect(() => () => stopRef.current?.(), []);

  const movable = columns.filter((column) => !column.pinned);
  const ids = movable.map((column) => column.id);

  const onPointerDown = (event: ReactPointerEvent, id: Id) => {
    const table = tableRef.current;
    const from = ids.indexOf(id);
    if (!onReorder || !table || from < 0 || event.button !== 0 || stopRef.current) return;

    const { pointerId, clientX: startX, clientY: startY } = event;
    const canHide = onHide !== undefined && movable[from]?.hideable === true;
    const listeners = new AbortController();
    let slots: ReturnType<typeof measure> = [];
    let phase: Phase | undefined;
    let target = from;
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const stop = () => {
      listeners.abort();
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      stopRef.current = undefined;
    };
    stopRef.current = stop;

    const measure = () => {
      const rows = [...table.querySelectorAll(".ix-hr, .ix-r")];
      return movable.map((column) => {
        const index = columns.indexOf(column);
        const cells = rows
          .map((row) => row.children[index])
          .filter((cell) => cell instanceof HTMLElement);
        const {
          left = 0,
          top = 0,
          width = 0,
          height = 0,
        } = cells[0]?.getBoundingClientRect() ?? {};
        return { cells, left, top, width, height, shift: 0 };
      });
    };

    const setPhase = (next: Phase) => {
      if (phase === next) return;
      phase = next;
      setDrag((current) => current && { ...current, phase: next });
    };

    const lift = () => {
      slots = measure();
      const me = slots[from]!;
      const box = table.getBoundingClientRect();
      const visible = (table.parentElement ?? table).getBoundingClientRect();
      slots.forEach((slot, index) => {
        if (index === from) return;
        for (const cell of slot.cells) cell.style.transition = `transform .24s ${EASE}`;
      });
      phase = "slide";
      setSettledId(undefined);
      setBinLeft(visible.left + visible.width / 2);
      setDrag({
        id,
        phase,
        ghost: { left: me.left - box.left, width: me.width, height: box.height },
        chip: { left: me.left, top: me.top, height: me.height },
      });
    };

    const moveColumn = (transform: string, transition?: string) => {
      for (const element of [...slots[from]!.cells, ghostRef.current]) {
        if (!element) continue;
        if (transition !== undefined) element.style.transition = transition;
        element.style.transform = transform;
      }
    };

    /** Slides the other columns aside to open a gap where the pointer is. */
    const makeRoom = (pointerX: number | undefined) => {
      const { width } = slots[from]!;
      target = from;
      slots.forEach((slot, index) => {
        if (index === from) return;
        const middle = slot.left + slot.width / 2;
        let shift = 0;
        if (pointerX !== undefined && index > from && pointerX > middle) {
          shift = -width;
          target = Math.max(target, index);
        } else if (pointerX !== undefined && index < from && pointerX < middle) {
          shift = width;
          target = Math.min(target, index);
        }
        if (slot.shift === shift) return;
        slot.shift = shift;
        for (const cell of slot.cells)
          cell.style.transform = shift ? `translate3d(${shift}px, 0, 0)` : "";
      });
    };

    const moveChip = (x: number, y: number) => {
      const me = slots[from]!;
      if (chipRef.current)
        chipRef.current.style.translate = `${x - me.left - 16}px ${y - me.top - me.height / 2}px`;
    };

    const follow = (x: number, y: number) => {
      if (canHide && y - startY > TEAR_DISTANCE) {
        if (phase === "slide") {
          moveColumn("");
          makeRoom(undefined);
        }
        moveChip(x, y);
        const bin = binRef.current?.getBoundingClientRect();
        const isOverBin =
          bin !== undefined &&
          x > bin.left - BIN_MARGIN &&
          x < bin.right + BIN_MARGIN &&
          y > bin.top - BIN_MARGIN &&
          y < bin.bottom + BIN_MARGIN;
        setPhase(isOverBin ? "bin" : "torn");
        return;
      }

      setPhase("slide");
      const me = slots[from]!;
      const first = slots[0]!;
      const last = slots.at(-1)!;
      const min = first.left - me.left - 12;
      const max = last.left + last.width - me.width - me.left + 12;
      const distance = Math.max(min, Math.min(max, x - startX));
      moveColumn(`translate3d(${distance}px, 0, 0)`);
      makeRoom(startX + distance);
    };

    const finish = (isReleased: boolean) => {
      listeners.abort();
      cancelAnimationFrame(frame);
      if (!phase) return stop();

      // The browser sends a click after the release; it must not sort the column.
      const ignoreClick = (click: Event) => {
        click.stopPropagation();
        click.preventDefault();
      };
      window.addEventListener("click", ignoreClick, true);
      setTimeout(() => window.removeEventListener("click", ignoreClick, true), 0);

      const me = slots[from]!;
      const isHiding = isReleased && phase === "bin";

      if (isHiding) {
        const bin = binRef.current?.getBoundingClientRect();
        if (bin) moveChip(bin.left + bin.width / 2, bin.top + bin.height / 2);
        for (const cell of me.cells) {
          cell.style.transition = "opacity .18s";
          cell.style.opacity = "0";
        }
        setPhase("gone");
      } else if (phase === "slide") {
        if (!isReleased) makeRoom(undefined);
        const slot = slots[target]!;
        const offset =
          target > from
            ? slot.left + slot.width - me.width - me.left
            : target < from
              ? slot.left - me.left
              : 0;
        moveColumn(`translate3d(${offset}px, 0, 0)`, `transform .2s ${EASE}`);
        setPhase("drop");
      } else {
        if (chipRef.current) chipRef.current.style.translate = "0 0";
        setPhase("back");
      }

      timer = setTimeout(() => {
        stop();
        // Both steps land in one paint, so the old order never flashes.
        flushSync(() => {
          setDrag(undefined);
          if (isHiding) {
            onHide?.(id);
          } else if (target !== from) {
            onReorder(ids.toSpliced(from, 1).toSpliced(target, 0, id));
            setSettledId(id);
          }
        });
        for (const cell of slots.flatMap((slot) => slot.cells)) {
          cell.style.transform = cell.style.transition = cell.style.opacity = "";
        }
      }, DROP_MS);
    };

    const { signal } = listeners;
    const onEnd = (end: PointerEvent) => {
      if (end.pointerId !== pointerId) return;
      // Apply the last position now: its frame may not have run yet.
      if (phase && end.type === "pointerup") follow(end.clientX, end.clientY);
      finish(end.type === "pointerup");
    };
    window.addEventListener(
      "pointermove",
      (move) => {
        if (move.pointerId !== pointerId) return;
        const { clientX, clientY } = move;
        if (!phase) {
          const distance = Math.max(Math.abs(clientX - startX), Math.abs(clientY - startY));
          if (distance < DRAG_THRESHOLD) return;
          lift();
        }
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => follow(clientX, clientY));
      },
      { signal },
    );
    window.addEventListener("pointerup", onEnd, { signal });
    window.addEventListener("pointercancel", onEnd, { signal });
    window.addEventListener("selectstart", (select) => select.preventDefault(), { signal });
    window.addEventListener(
      "keydown",
      (key) => {
        if (!phase) return;
        // Page shortcuts could change the columns under the drag.
        key.stopPropagation();
        if (key.key !== "Escape") return;
        key.preventDefault();
        finish(false);
      },
      { signal, capture: true },
    );
  };

  const onKeyDown = (event: ReactKeyboardEvent, id: Id) => {
    if (!event.altKey || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    const from = ids.indexOf(id);
    const to = from + (event.key === "ArrowRight" ? 1 : -1);
    if (stopRef.current || to < 0 || to >= ids.length) return;
    onReorder?.(ids.toSpliced(from, 1).toSpliced(to, 0, id));
  };

  return {
    tableRef,
    ghostRef,
    chipRef,
    binRef,
    drag,
    binLeft,
    settledId,
    onSettled: () => setSettledId(undefined),
    onPointerDown,
    onKeyDown,
  };
}
