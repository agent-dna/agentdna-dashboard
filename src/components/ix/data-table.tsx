"use client";

import { Fragment, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";

import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

import { useColumnDrag } from "./use-column-drag";

export type Column<Row, Id extends string = string> = {
  id: Id;
  header: string;
  cell: (row: Row) => ReactNode;
  /** CSS grid track, e.g. "132px" or "minmax(220px, 1fr)". */
  width: string;
  /** Prototype class for the cell's layout, e.g. "c-pr". */
  cellClassName?: string;
  /** Plain-language explanation, shown on hover. */
  tip?: string;
  /** Shows the sort arrows. Without `onSort` the arrows are there but do nothing. */
  sort?: {
    direction?: "up" | "down";
    onSort?: () => void;
    /** Its place among several sorts, from 1. */
    position?: number;
  };
  /** Stays in place when the other columns can be dragged. Use it for the first or last column. */
  pinned?: boolean;
  /** Can be hidden by dragging it onto the bin, when the table has `onColumnHide`. */
  hideable?: boolean;
};

export type TableGroup<Row> = {
  label?: string;
  rows: readonly Row[];
  /** Shown next to the label. The number of `rows` when left out. */
  count?: number;
  /** Text on the right of the header. */
  note?: string;
  /** Makes the header a button that opens and closes the group. */
  toggle?: { open: boolean; onToggle: () => void };
  /** A last row that shows more of the group. */
  more?: { label: string; hint: string; onClick: () => void };
};

export type DataTableProps<Row, Id extends string = string> = {
  /** Accessible name for the table. */
  label: string;
  columns: readonly Column<Row, Id>[];
  /** One group without a label is a plain table. */
  groups: readonly TableGroup<Row>[];
  getRowKey: (row: Row) => string;
  /** Makes rows clickable and focusable: ↑ ↓ move between rows, Enter opens one. */
  onRowOpen?: (row: Row) => void;
  density?: "comfortable" | "compact";
  /** Below this width the table scrolls sideways instead of squashing its columns. */
  minWidth?: number;
  /** Class of the scrolling box around the table. */
  scrollClassName?: string;
  /**
   * Lets people move columns by dragging a header, or with Alt + ← →. Receives the ids of the
   * columns that aren't pinned, in their new order; pass `columns` back in that order.
   */
  onColumnReorder?: (ids: Id[]) => void;
  /** Needs `onColumnReorder`. Offer another way to show the column again. */
  onColumnHide?: (id: Id) => void;
};

/**
 * Generic table. Describe each column once and pass any row type.
 * Columns contain functions, so render this from a Client Component.
 */
export function DataTable<Row, Id extends string = string>({
  label,
  columns,
  groups,
  getRowKey,
  onRowOpen,
  density = "comfortable",
  minWidth,
  scrollClassName = "overflow-x-auto",
  onColumnReorder,
  onColumnHide,
}: DataTableProps<Row, Id>) {
  const { tableRef, ghostRef, chipRef, binRef, drag, binLeft, settledId, ...columnDrag } =
    useColumnDrag({
      columns,
      onReorder: onColumnReorder,
      onHide: onColumnHide,
    });
  const phase = drag?.phase;
  const dragged = columns.find((column) => column.id === drag?.id);
  const isTorn = phase === "torn" || phase === "bin" || phase === "back" || phase === "gone";
  const gridTemplateColumns = columns.map((column) => column.width).join(" ");

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>, row: Row) => {
    // Ignore keys pressed inside a button or link in the row.
    if (event.target !== event.currentTarget) return;

    if (event.key === "Enter") {
      event.preventDefault();
      onRowOpen?.(row);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const rows = [...(event.currentTarget.parentElement?.querySelectorAll(".ix-r") ?? [])];
      const target = rows[rows.indexOf(event.currentTarget) + (event.key === "ArrowDown" ? 1 : -1)];
      if (target instanceof HTMLElement) target.focus();
    }
  };

  const onClick = (event: MouseEvent<HTMLDivElement>, row: Row) => {
    // A control inside the row handles its own click.
    if (event.target instanceof Element && event.target.closest("a, button, input, select, label"))
      return;
    onRowOpen?.(row);
  };

  return (
    <div className={scrollClassName}>
      <div
        ref={tableRef}
        role="table"
        aria-label={label}
        className={cn(
          "ix-tbl",
          density,
          drag && "ix-dragging",
          phase === "drop" && "ix-dropping",
          isTorn && "ix-torn",
        )}
        style={{ minWidth }}
      >
        <div role="row" className="ix-hr" style={{ gridTemplateColumns }}>
          {columns.map((column) => {
            const isMovable = onColumnReorder !== undefined && !column.pinned;
            return (
              <span
                key={column.id}
                role="columnheader"
                className={cn(
                  `h-${column.id}`,
                  isMovable && "mv",
                  drag?.id === column.id && "ix-lift",
                  settledId === column.id && "ix-settle",
                )}
                title={
                  isMovable
                    ? [column.tip, "Drag to move this column."].filter(Boolean).join(" ")
                    : column.tip
                }
                aria-sort={ariaSort(column.sort?.direction)}
                {...(isMovable && {
                  tabIndex: 0,
                  "aria-label": `${column.header} column. Drag, or press Alt and an arrow key, to move it.`,
                  onPointerDown: (event) => columnDrag.onPointerDown(event, column.id),
                  onKeyDown: (event) => columnDrag.onKeyDown(event, column.id),
                  onAnimationEnd: columnDrag.onSettled,
                })}
              >
                {isMovable ? <Icon family="ix-i" name="grip" className="grip" /> : null}
                {column.sort ? (
                  <button
                    type="button"
                    // A disabled button would swallow the press that starts a drag.
                    className={cn(
                      "ix-sort disabled:pointer-events-none",
                      column.sort.direction && "on",
                    )}
                    disabled={!column.sort.onSort}
                    onClick={column.sort.onSort}
                  >
                    {column.header}
                    <Icon
                      family="ix-i"
                      name={column.sort.direction ? `sort-${column.sort.direction}` : "sort"}
                    />
                    {column.sort.position === undefined ? null : (
                      <em className="nx-si">{column.sort.position}</em>
                    )}
                  </button>
                ) : (
                  <span>{column.header}</span>
                )}
              </span>
            );
          })}
        </div>

        {groups.map((group, index) => (
          <Fragment key={group.label ?? index}>
            {group.label === undefined ? null : group.toggle ? (
              <button
                type="button"
                className="ix-g gx-g"
                aria-expanded={group.toggle.open}
                onClick={group.toggle.onToggle}
              >
                <Icon family="ix-i" name={group.toggle.open ? "chevD" : "chevR"} />
                {group.label}
                <span>{(group.count ?? group.rows.length).toLocaleString("en-US")}</span>
                <em>{group.note}</em>
              </button>
            ) : (
              <div className="ix-g">
                {group.label}
                <span>{group.count ?? group.rows.length}</span>
              </div>
            )}
            {group.rows.map((row) => (
              <div
                key={getRowKey(row)}
                role="row"
                className={cn("ix-r", !onRowOpen && "flat")}
                style={{ gridTemplateColumns, cursor: onRowOpen ? undefined : "default" }}
                tabIndex={onRowOpen ? 0 : undefined}
                onClick={onRowOpen ? (event) => onClick(event, row) : undefined}
                onKeyDown={onRowOpen ? (event) => onKeyDown(event, row) : undefined}
              >
                {columns.map((column) => (
                  <span
                    key={column.id}
                    role="cell"
                    className={cn(column.cellClassName, drag?.id === column.id && "ix-lift")}
                  >
                    {column.cell(row)}
                  </span>
                ))}
              </div>
            ))}
            {group.more ? (
              <button type="button" className="gx-more" onClick={group.more.onClick}>
                {group.more.label}
                <span>{group.more.hint}</span>
              </button>
            ) : null}
          </Fragment>
        ))}
        {drag ? <div ref={ghostRef} className="ix-colghost" style={drag.ghost} /> : null}
      </div>

      {drag && dragged?.hideable && onColumnHide ? (
        <div
          ref={chipRef}
          aria-hidden
          className={cn(
            "ix-colchip",
            (phase === "torn" || phase === "bin" || phase === "gone") && "show",
            (phase === "bin" || phase === "gone") && "over",
            (phase === "back" || phase === "gone") && "back",
            phase === "gone" && "gone",
          )}
          style={drag.chip}
        >
          <Icon family="ix-i" name="grip" />
          {dragged.header}
        </div>
      ) : null}
      {/* Always there, so it can slide both in and out. */}
      {onColumnReorder && onColumnHide ? (
        <div
          ref={binRef}
          aria-hidden
          className={cn(
            "ix-bin",
            dragged?.hideable && phase !== "drop" && phase !== "back" && "show",
            (phase === "bin" || phase === "gone") && "on",
          )}
          style={{ left: binLeft }}
        >
          <span className="ic">
            <Icon family="ix-i" name="trash" />
          </span>
          <span>
            <b>Drop to hide this column</b>
            <em>
              Show it again from <Icon family="ix-i" name="pencil" /> Edit view
            </em>
          </span>
        </div>
      ) : null}
    </div>
  );
}

/** The arrow points down for "newest first", which is a descending order. */
function ariaSort(direction?: "up" | "down") {
  if (!direction) return undefined;
  return direction === "down" ? "descending" : "ascending";
}
