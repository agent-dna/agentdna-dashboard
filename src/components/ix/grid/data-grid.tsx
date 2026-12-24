"use client";

import { type ReactNode, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";

import { Button, ButtonCount, IconButton, LinkButton } from "@/components/ix/button";
import { AddChip, ChipBar, ChipDivider } from "@/components/ix/chip";
import { type Column, DataTable, type TableGroup } from "@/components/ix/data-table";
import { PopoverHeading, PopoverOption } from "@/components/ix/popover";
import { SearchInput } from "@/components/ix/search-input";
import { useOverlays } from "@/components/overlays/overlay-context";
import { Icon } from "@/components/ui/icon";
import { mergeOrder } from "@/lib/merge-order";
import { cn } from "@/lib/utils";

import { AdvancedMenu, FilterMenu, RuleMenu, SortMenu } from "./grid-menus";
import { createAnchors, GridPopover } from "./grid-popover";
import {
  type GridGroup,
  type GridQuery,
  groupRows,
  isRuleSet,
  newRule,
  OPERATORS,
  pointsUp,
  type PropMap,
  queryRows,
  type Rule,
  type SortMap,
  type SortState,
} from "./model";
import { defaultGridView, useGridView } from "./use-grid-view";

/** Rows a group shows before "Show more", and how many each click adds. */
const GROUP_ROWS = 5;
const GROUP_STEP = 20;

export type GridColumn<Row> = {
  id: string;
  header: string;
  /** CSS grid track, e.g. "132px" or "minmax(220px, 1fr)". Its first number is the minimum width. */
  width: string;
  cell: (row: Row) => ReactNode;
  /** The design's class for the cell's layout, e.g. "c-pr" or "fa-2". */
  cellClassName?: string;
  tip?: string;
  /** Key in `sorts`: makes the header sort the table. */
  sort?: string;
  /** Stays at the end; can't be moved or hidden. */
  pinned?: boolean;
  /** Can be moved, but not hidden. */
  locked?: boolean;
  /** Hidden until turned on in Edit view. */
  hidden?: boolean;
  /** Shows itself while the table is filtered or sorted by the property with the same id. */
  showWhenUsed?: boolean;
};

export type DataGridProps<Row> = {
  /** Where this table's view is saved in the browser, e.g. "adna.agents.view". Unique per table. */
  storageKey: string;
  /** What a row is, e.g. `["agent", "agents"]`. */
  noun: readonly [one: string, many: string];
  title?: string;
  rows: readonly Row[];
  getRowId: (row: Row) => string;
  columns: readonly GridColumn<Row>[];
  props?: PropMap<Row>;
  sorts: SortMap<Row>;
  defaultSort: SortState;
  groups?: Readonly<Record<string, GridGroup<Row>>>;
  /** The text the search box looks through. */
  searchText: (row: Row) => string;
  searchLabel: string;
  /** Without it rows aren't clickable. */
  onRowOpen?: (row: Row) => void;
  /** Select filters that are on at first, e.g. `{ team: ["Finance"] }`. Change the `key` to apply new ones. */
  initialFilters?: Readonly<Record<string, readonly string[]>>;
  pageSize?: number;
  /** The real number of rows, when `rows` is only the latest part of them. */
  total?: number;
  /** No card of its own: it sits inside another one, e.g. under tabs. */
  inner?: boolean;
  /** Leaves out the number of rows until a filter hides some, when it is already shown nearby. */
  quiet?: boolean;
  /** Only the header row and rows, for short tables. */
  bare?: boolean;
  /** Replaces the text under the table. */
  note?: ReactNode;
  /** Shown when there are no rows at all. */
  emptyText?: string;
};

type OpenMenu =
  | { kind: "filter" | "sort" | "advanced" | "group" | "edit"; anchor: string }
  | { kind: "rule"; anchor: string; id: number };

const noProps = {};
const ruleAnchor = (id: number) => `rule-${id}`;
const count = (value: number) => value.toLocaleString("en-US");
const plural = (value: number, [one, many]: readonly [string, string]) =>
  value === 1 ? one : many;
const minWidthOf = (width: string) => Number.parseInt(width.replace("minmax(", ""), 10) || 0;

/**
 * The design's table (`grid.js`): search, filters, sorts, groups, and columns people can move, hide and
 * resize in height. Give it any row type; it works on the `rows` it gets, in the browser.
 */
export function DataGrid<Row>({
  storageKey,
  noun,
  title,
  rows,
  getRowId,
  columns,
  props = noProps,
  sorts: sortOptions,
  defaultSort,
  groups = noProps,
  searchText,
  searchLabel,
  onRowOpen,
  initialFilters,
  pageSize = 50,
  total,
  inner = false,
  quiet = false,
  bare = false,
  note,
  emptyText,
}: DataGridProps<Row>) {
  const { toast } = useOverlays();
  const [view, setView] = useGridView(storageKey);

  const [query, setQuery] = useState<GridQuery>(() => ({
    search: "",
    rules: Object.entries(initialFilters ?? {}).map(([prop, values], index) => ({
      ...newRule(index + 1, prop, props),
      values,
    })),
    advanced: null,
    sorts: [defaultSort],
  }));
  const [groupKey, setGroupKey] = useState("none");
  const [shown, setShown] = useState(pageSize);
  const [groupShown, setGroupShown] = useState<Record<string, number>>({});
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const [menu, setMenu] = useState<OpenMenu | null>(null);
  /** Columns turned off while a filter or sort was showing them. */
  const [keptHidden, setKeptHidden] = useState<ReadonlySet<string>>(new Set());

  const rootRef = useRef<HTMLElement>(null);
  const [anchors] = useState(createAnchors);
  const lastRuleId = useRef(Object.keys(initialFilters ?? {}).length);
  const nextRuleId = () => ++lastRuleId.current;

  /** Any change to what is listed starts again from the first page. */
  const refine = (change: Partial<GridQuery>) => {
    setQuery((current) => ({ ...current, ...change }));
    setShown(pageSize);
    setGroupShown({});
  };
  const closeMenu = () => setMenu(null);
  const toggleMenu = (next: OpenMenu) =>
    setMenu((current) => (current?.anchor === next.anchor ? null : next));
  const reset = () => {
    refine({ search: "", rules: [], advanced: null, sorts: [defaultSort] });
    closeMenu();
  };

  const visible = useMemo(
    () => queryRows(rows, query, { searchText, props, sorts: sortOptions }),
    [rows, query, searchText, props, sortOptions],
  );

  const activeRules = query.rules.filter((rule) => isRuleSet(rule, props));
  const activeAdvanced = query.advanced?.rules.filter((rule) => isRuleSet(rule, props)) ?? [];
  const filterCount = activeRules.length + activeAdvanced.length;
  const [onlySort] = query.sorts;
  const isDefault =
    query.search === "" &&
    query.rules.length === 0 &&
    query.advanced === null &&
    query.sorts.length === 1 &&
    onlySort?.key === defaultSort.key &&
    onlySort.direction === defaultSort.direction;

  // ---- Columns ----
  const movable = columns.filter((column) => !column.pinned);
  const defaultOrder = movable.map((column) => column.id);
  const fullOrder = mergeOrder(defaultOrder, view.order);
  const isUsed = (id: string) =>
    activeRules.some((rule) => rule.prop === id) ||
    activeAdvanced.some((rule) => rule.prop === id) ||
    query.sorts.some((sort) => sort.key === id);
  const isShown = (column: GridColumn<Row>) =>
    column.pinned ||
    column.locked ||
    (view.columns[column.id] ?? !column.hidden) ||
    (column.showWhenUsed === true && !keptHidden.has(column.id) && isUsed(column.id));
  const setColumnShown = (id: string, isOn: boolean) => {
    setView({ columns: { ...view.columns, [id]: isOn } });
    setKeptHidden((current) => {
      const next = new Set(current);
      if (isOn) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const tableColumns: Column<Row>[] = [
    ...fullOrder.flatMap((id) => movable.find((column) => column.id === id) ?? []),
    ...columns.filter((column) => column.pinned),
  ]
    .filter(isShown)
    .map((column) => {
      const key = column.sort;
      const option = key === undefined ? undefined : sortOptions[key];
      const position = query.sorts.findIndex((sort) => sort.key === key);
      const current = query.sorts[position];
      return {
        id: column.id,
        header: column.header,
        width: column.width,
        cell: column.cell,
        cellClassName: column.cellClassName,
        tip: column.tip,
        pinned: column.pinned,
        hideable: !column.pinned && !column.locked && !bare,
        sort:
          key !== undefined && option
            ? {
                direction: current
                  ? pointsUp(option.descending, current.direction)
                    ? "up"
                    : "down"
                  : undefined,
                position: current && query.sorts.length > 1 ? position + 1 : undefined,
                onSort: () => {
                  const isOnly = query.sorts.length === 1 && current;
                  refine({
                    sorts: [{ key, direction: isOnly && current.direction === 1 ? -1 : 1 }],
                  });
                  closeMenu();
                },
              }
            : undefined,
      };
    });

  // When the columns' minimum widths don't fit, the table scrolls inside its card.
  const minWidth = tableColumns.reduce((sum, column) => sum + minWidthOf(column.width), 0);
  const [width, setWidth] = useState(Number.POSITIVE_INFINITY);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setWidth(root.clientWidth));
    observer.observe(root);
    return () => observer.disconnect();
  }, []);
  const isWide = minWidth > width;

  // ---- Rows ----
  const group = groups[groupKey];
  let tableGroups: TableGroup<Row>[] = [];
  let footer: ReactNode = null;
  if (visible.length > 0 && group) {
    const list = groupRows(visible, group);
    const areAllClosed = list.every(({ label }) => closed.has(label));
    tableGroups = list.map(({ label, rows: members }) => {
      const open = !closed.has(label);
      const size =
        groupShown[label] ?? (members.length <= GROUP_ROWS + 3 ? members.length : GROUP_ROWS);
      const left = members.length - size;
      return {
        label,
        rows: open ? members.slice(0, size) : [],
        count: members.length,
        note: group.note?.(members),
        toggle: {
          open,
          onToggle: () =>
            setClosed((current) => {
              const next = new Set(current);
              if (open) next.add(label);
              else next.delete(label);
              return next;
            }),
        },
        more:
          open && left > 0
            ? {
                label: `Show ${Math.min(GROUP_STEP, left)} more`,
                hint: `${count(left)} left in ${label}`,
                onClick: () => setGroupShown({ ...groupShown, [label]: size + GROUP_STEP }),
              }
            : undefined,
      };
    });
    footer = (
      <>
        {`${list.length} ${plural(list.length, ["group", "groups"])} · ${count(visible.length)} ${plural(visible.length, noun)} · `}
        <LinkButton
          onClick={() =>
            setClosed(areAllClosed ? new Set() : new Set(list.map(({ label }) => label)))
          }
        >
          {areAllClosed ? "Open all" : "Close all"}
        </LinkButton>
      </>
    );
  } else if (visible.length > 0) {
    const size = Math.min(visible.length, shown);
    tableGroups = [{ rows: visible.slice(0, size) }];
    footer = (
      <>
        {`Showing ${count(size)} of ${count(visible.length)}`}
        {visible.length > size ? (
          <>
            {" · "}
            <LinkButton onClick={() => setShown(shown + pageSize)}>
              Show {Math.min(pageSize, visible.length - size)} more
            </LinkButton>
          </>
        ) : null}
      </>
    );
  }

  const real = total ?? rows.length;
  let summary = count(rows.length);
  if (visible.length < rows.length)
    summary = `${count(visible.length)} of ${real > rows.length ? "the latest " : ""}${count(rows.length)}`;
  else if (real > rows.length) summary = `Latest ${count(rows.length)} of ${count(real)}`;
  else if (quiet) summary = "";
  else if (inner) summary += ` ${plural(rows.length, noun)}`;

  // J / K move between rows from anywhere on the page, like ↑ / ↓ on a focused row.
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    const step = { j: 1, k: -1 }[event.key.toLowerCase()];
    const { target } = event;
    if (!step || bare || !onRowOpen) return;
    if (
      target instanceof Element &&
      target.closest("input, textarea, select, [contenteditable], [role=dialog]")
    )
      return;
    const list = [...(rootRef.current?.querySelectorAll<HTMLElement>(".ix-r") ?? [])];
    const index = list.findIndex((row) => row === document.activeElement);
    const next = list[index < 0 ? 0 : index + step];
    if (!next) return;
    event.preventDefault();
    next.focus();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event);
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, []);

  const openRule =
    menu?.kind === "rule" ? query.rules.find((rule) => rule.id === menu.id) : undefined;
  const hasGroups = Object.keys(groups).length > 0;
  const isMenuOpen = (key: string) => menu?.anchor === key;

  return (
    <section ref={rootRef} className={cn(inner ? "gx-in" : "ix-card", "gx")}>
      {bare ? null : (
        <>
          <div className="ix-ch">
            <span className="ttl">
              {title ? <b>{title}</b> : null}
              <span className="sub">{summary}</span>
            </span>
            <Button
              ref={anchors.register("filter")}
              active={filterCount > 0}
              aria-haspopup="dialog"
              aria-expanded={isMenuOpen("filter")}
              onClick={() => toggleMenu({ kind: "filter", anchor: "filter" })}
            >
              <Icon family="ix-i" name="filter" />
              Filter
              {filterCount ? <ButtonCount>{filterCount}</ButtonCount> : null}
            </Button>
            <Button
              ref={anchors.register("sort")}
              aria-haspopup="dialog"
              aria-expanded={isMenuOpen("sort")}
              onClick={() => toggleMenu({ kind: "sort", anchor: "sort" })}
            >
              <Icon family="ix-i" name="sort" />
              Sort
              {query.sorts.length ? <ButtonCount>{query.sorts.length}</ButtonCount> : null}
            </Button>
            {hasGroups ? (
              <Button
                ref={anchors.register("group")}
                active={group !== undefined}
                aria-haspopup="dialog"
                aria-expanded={isMenuOpen("group")}
                onClick={() => toggleMenu({ kind: "group", anchor: "group" })}
              >
                <Icon family="ix-i" name="layers" />
                Group by: {group?.label ?? "None"}
                <Icon family="ix-i" name="chevD" className="cv" />
              </Button>
            ) : null}
            <SearchInput
              label={searchLabel}
              shortcut="/"
              value={query.search}
              onValueChange={(search) => refine({ search })}
            />
            <IconButton
              ref={anchors.register("edit")}
              icon="pencil"
              label="Edit view"
              title="Edit view: Choose columns and row height"
              aria-haspopup="dialog"
              aria-expanded={isMenuOpen("edit")}
              onClick={() => toggleMenu({ kind: "edit", anchor: "edit" })}
            />
          </div>

          <ChipBar>
            {onlySort ? (
              <>
                <button
                  ref={anchors.register("sort-chip")}
                  type="button"
                  className="nx-chip on"
                  onClick={() => toggleMenu({ kind: "sort", anchor: "sort-chip" })}
                >
                  <SortLabel sorts={query.sorts} options={sortOptions} />
                  <Icon family="ix-i" name="chevD" className="cv" />
                </button>
                <ChipDivider />
              </>
            ) : null}
            {query.advanced ? (
              <button
                ref={anchors.register("advanced")}
                type="button"
                className={cn("nx-chip", activeAdvanced.length > 0 && "on")}
                onClick={() => toggleMenu({ kind: "advanced", anchor: "advanced" })}
              >
                <Icon family="ix-i" name="filter" />
                <b>
                  {query.advanced.rules.length}{" "}
                  {plural(query.advanced.rules.length, ["rule", "rules"])}
                </b>
                <Icon family="ix-i" name="chevD" className="cv" />
              </button>
            ) : null}
            {query.rules.map((rule) => {
              const prop = props[rule.prop];
              if (!prop) return null;
              const key = ruleAnchor(rule.id);
              return (
                <button
                  key={rule.id}
                  ref={anchors.register(key)}
                  type="button"
                  className={cn("nx-chip", isRuleSet(rule, props) && "on")}
                  onClick={() => toggleMenu({ kind: "rule", anchor: key, id: rule.id })}
                >
                  <Icon family="ix-i" name={prop.icon} />
                  <span className="t">
                    <RuleLabel rule={rule} props={props} />
                  </span>
                  <Icon family="ix-i" name="chevD" className="cv" />
                </button>
              );
            })}
            <AddChip
              ref={anchors.register("add")}
              onClick={() => toggleMenu({ kind: "filter", anchor: "add" })}
            >
              Filter
            </AddChip>
            <span className="sp" />
            {isDefault ? null : <LinkButton onClick={reset}>Reset</LinkButton>}
          </ChipBar>
        </>
      )}

      <DataTable
        label={title ?? noun[1]}
        columns={tableColumns}
        groups={tableGroups}
        getRowKey={getRowId}
        onRowOpen={onRowOpen}
        density={view.density}
        minWidth={isWide ? minWidth : undefined}
        scrollClassName={cn("gx-scroll", isWide && "wide overflow-x-auto")}
        onColumnReorder={(ids) => setView({ order: mergeOrder(fullOrder, ids) })}
        onColumnHide={
          bare
            ? undefined
            : (id) => {
                setColumnShown(id, false);
                const header = columns.find((column) => column.id === id)?.header;
                toast(
                  <>
                    Hid the {header} column{" "}
                    <span className="muted">· show it again from Edit view</span>
                  </>,
                  { undo: () => setColumnShown(id, true) },
                );
              }
        }
      />
      {visible.length === 0 ? (
        <div className="ix-empty">
          {rows.length ? (
            <>
              <b>No {noun[1]} match</b>
              <span>Try a different search or clear the filters.</span>
              <Button onClick={reset}>Clear search and filters</Button>
            </>
          ) : (
            <b>{emptyText ?? `No ${noun[1]}`}</b>
          )}
        </div>
      ) : null}
      {bare && !note ? null : (
        <div className="ix-foot">
          <span>{note ?? footer}</span>
        </div>
      )}

      {menu?.kind === "filter" ? (
        <GridPopover
          label="Add a filter"
          anchors={anchors}
          anchorKey={menu.anchor}
          width={260}
          className="nx-menu"
          onClose={closeMenu}
        >
          <FilterMenu
            props={props}
            rules={query.rules}
            onPick={(prop) => {
              const existing = query.rules.find((rule) => rule.prop === prop);
              const rule = existing ?? newRule(nextRuleId(), prop, props);
              if (!existing) refine({ rules: [...query.rules, rule] });
              setMenu({ kind: "rule", anchor: ruleAnchor(rule.id), id: rule.id });
            }}
            onAdvanced={() => {
              const [first] = Object.keys(props);
              if (first === undefined) return;
              if (!query.advanced)
                refine({ advanced: { join: "and", rules: [newRule(nextRuleId(), first, props)] } });
              setMenu({ kind: "advanced", anchor: "advanced" });
            }}
          />
        </GridPopover>
      ) : null}
      {menu && openRule ? (
        <GridPopover
          key={openRule.id}
          label="Filter"
          anchors={anchors}
          anchorKey={menu.anchor}
          width={300}
          className="nx-chippop"
          onClose={closeMenu}
        >
          <RuleMenu
            rule={openRule}
            props={props}
            rows={rows}
            onChange={(rule) =>
              refine({
                rules: query.rules.map((other) => (other.id === rule.id ? rule : other)),
              })
            }
            onDelete={() => {
              refine({ rules: query.rules.filter((other) => other.id !== openRule.id) });
              closeMenu();
            }}
          />
        </GridPopover>
      ) : null}
      {menu?.kind === "advanced" && query.advanced ? (
        <GridPopover
          label="Advanced filter"
          anchors={anchors}
          anchorKey={menu.anchor}
          width={600}
          className="nx-advpop"
          onClose={closeMenu}
        >
          <AdvancedMenu
            filter={query.advanced}
            props={props}
            nextId={nextRuleId}
            onChange={(advanced) => {
              refine({ advanced });
              if (!advanced) closeMenu();
            }}
          />
        </GridPopover>
      ) : null}
      {menu?.kind === "sort" ? (
        <GridPopover
          label="Sort"
          anchors={anchors}
          anchorKey={menu.anchor}
          width={380}
          className="nx-sortpop"
          onClose={closeMenu}
        >
          <SortMenu
            sorts={query.sorts}
            options={sortOptions}
            onChange={(sorts) => refine({ sorts })}
            onClear={() => {
              refine({ sorts: [] });
              closeMenu();
            }}
          />
        </GridPopover>
      ) : null}
      {menu?.kind === "group" ? (
        <GridPopover
          label="Group by"
          anchors={anchors}
          anchorKey={menu.anchor}
          width={200}
          onClose={closeMenu}
        >
          {[
            ["none", "None"] as const,
            ...Object.entries(groups).map(([key, g]) => [key, g.label] as const),
          ].map(([key, label]) => (
            <PopoverOption
              key={key}
              kind="radio"
              selected={groupKey === key}
              onClick={() => {
                setGroupKey(key);
                setClosed(new Set());
                refine({});
                closeMenu();
              }}
            >
              {label}
            </PopoverOption>
          ))}
        </GridPopover>
      ) : null}
      {menu?.kind === "edit" ? (
        <GridPopover
          label="Edit view"
          anchors={anchors}
          anchorKey={menu.anchor}
          width={260}
          align="right"
          className="ix-edit"
          onClose={closeMenu}
        >
          <PopoverHeading>Columns</PopoverHeading>
          {fullOrder.map((id) => {
            const column = movable.find((other) => other.id === id);
            if (!column || column.locked) return null;
            return (
              <PopoverOption
                key={id}
                kind="checkbox"
                selected={isShown(column)}
                onClick={() => setColumnShown(id, !isShown(column))}
              >
                {column.header}
              </PopoverOption>
            );
          })}
          <PopoverHeading>Row height</PopoverHeading>
          <div className="dens">
            {(["comfortable", "compact"] as const).map((density) => (
              <button
                key={density}
                type="button"
                aria-pressed={view.density === density}
                onClick={() => setView({ density })}
              >
                {density === "comfortable" ? "Comfortable" : "Compact"}
              </button>
            ))}
          </div>
          <hr />
          <button type="button" onClick={() => setView(defaultGridView)}>
            Reset view
          </button>
        </GridPopover>
      ) : null}
    </section>
  );
}

function SortLabel<Row>({
  sorts,
  options,
}: {
  sorts: readonly SortState[];
  options: SortMap<Row>;
}) {
  const [first] = sorts;
  const option = first && options[first.key];
  if (!first || !option) return null;
  if (sorts.length > 1)
    return (
      <>
        <Icon family="ix-i" name="sort" />
        <b>{sorts.length} sorts</b>
      </>
    );
  return (
    <>
      <Icon
        family="ix-i"
        name={pointsUp(option.descending, first.direction) ? "arrowU" : "arrowD"}
      />
      <b>{option.label}:</b>
      <span className="v">{option.directions[first.direction === 1 ? 0 : 1]}</span>
    </>
  );
}

function RuleLabel<Row>({ rule, props }: { rule: Rule; props: PropMap<Row> }) {
  const prop = props[rule.prop];
  if (!prop) return null;
  if (!isRuleSet(rule, props)) return <b>{prop.label}</b>;
  if (prop.type === "select") {
    const labels = new Map(prop.options);
    return (
      <>
        <b>
          {prop.label}
          {rule.op === "not" ? " is not" : ""}:
        </b>{" "}
        {rule.values.map((value) => labels.get(value) ?? value).join(", ")}
      </>
    );
  }
  if (prop.type === "text")
    return (
      <>
        <b>
          {prop.label}
          {rule.op === "nhas" ? " doesn’t contain" : " contains"}:
        </b>{" "}
        “{rule.text.trim()}”
      </>
    );
  return (
    <>
      <b>{prop.label}</b> {OPERATORS.number.find(([op]) => op === rule.op)?.[1]} {rule.text}
    </>
  );
}
