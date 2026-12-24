import type { ReactNode } from "react";

import type { IconName } from "@/components/ui/icon";

/** Something a table can be filtered by. */
export type GridProp<Row> = { label: string; icon: IconName } & (
  | {
      type: "select";
      get: (row: Row) => readonly string[];
      /** `[value, label]` pairs, in menu order. */
      options: readonly (readonly [value: string, label: string])[];
      /** Draws an option, e.g. as a badge. Plain text when left out. */
      tag?: (value: string, label: string) => ReactNode;
    }
  | { type: "text"; get: (row: Row) => string; placeholder?: string }
  | { type: "number"; get: (row: Row) => number; placeholder?: string }
);

export type GridSort<Row> = {
  label: string;
  icon: IconName;
  /** Names of the first and second direction, e.g. `["Most first", "Fewest first"]`. */
  directions: readonly [string, string];
  /** Rows go from the lowest key to the highest in the first direction. `null` always comes last. */
  key: (row: Row) => string | number | null;
  /** The first direction reads as descending ("most first"): the arrow then points down. */
  descending?: boolean;
};

export type GridGroup<Row> = {
  label: string;
  of: (row: Row) => { rank: number | string; label: string };
  /** Text on the right of a group's header. */
  note?: (rows: readonly Row[]) => string;
};

export type Operator = "is" | "not" | "has" | "nhas" | "gte" | "lte" | "eq" | "gt" | "lt";

export const OPERATORS: Record<GridProp<never>["type"], readonly (readonly [Operator, string])[]> =
  {
    select: [
      ["is", "is"],
      ["not", "is not"],
    ],
    text: [
      ["has", "contains"],
      ["nhas", "does not contain"],
    ],
    number: [
      ["gte", "≥"],
      ["lte", "≤"],
      ["eq", "="],
      ["gt", ">"],
      ["lt", "<"],
    ],
  };

/** One filter. `values` is for select properties, `text` for text and number ones. */
export type Rule = {
  id: number;
  prop: string;
  op: Operator;
  values: readonly string[];
  text: string;
};
export type AdvancedFilter = { join: "and" | "or"; rules: readonly Rule[] };
/** `direction` 1 is the sort's first direction, -1 its second. */
export type SortState = { key: string; direction: 1 | -1 };

export type GridQuery = {
  search: string;
  rules: readonly Rule[];
  advanced: AdvancedFilter | null;
  sorts: readonly SortState[];
};

export type PropMap<Row> = Readonly<Record<string, GridProp<Row>>>;
export type SortMap<Row> = Readonly<Record<string, GridSort<Row>>>;

export function newRule<Row>(id: number, prop: string, props: PropMap<Row>): Rule {
  const type = props[prop]?.type ?? "text";
  return { id, prop, op: OPERATORS[type][0]![0], values: [], text: "" };
}

/** A rule without a value doesn't filter anything yet. */
export function isRuleSet<Row>(rule: Rule, props: PropMap<Row>) {
  const text = rule.text.trim();
  switch (props[rule.prop]?.type) {
    case "select":
      return rule.values.length > 0;
    case "text":
      return text !== "";
    case "number":
      return text !== "" && !Number.isNaN(Number(text));
    default:
      return false;
  }
}

export function matchesRule<Row>(rule: Rule, row: Row, props: PropMap<Row>): boolean {
  const prop = props[rule.prop];
  if (!prop) return true;
  if (prop.type === "select") {
    const values = prop.get(row);
    const hit = rule.values.some((value) => values.includes(value));
    return rule.op === "not" ? !hit : hit;
  }
  if (prop.type === "text") {
    const hit = prop.get(row).toLowerCase().includes(rule.text.trim().toLowerCase());
    return rule.op === "nhas" ? !hit : hit;
  }
  const actual = prop.get(row);
  const wanted = Number(rule.text);
  switch (rule.op) {
    case "gte":
      return actual >= wanted;
    case "lte":
      return actual <= wanted;
    case "gt":
      return actual > wanted;
    case "lt":
      return actual < wanted;
    default:
      return actual === wanted;
  }
}

/** The rows that match the search and every filter, sorted. Ties keep their original order. */
export function queryRows<Row>(
  rows: readonly Row[],
  query: GridQuery,
  config: { searchText: (row: Row) => string; props: PropMap<Row>; sorts: SortMap<Row> },
): Row[] {
  const search = query.search.trim().toLowerCase();
  const rules = query.rules.filter((rule) => isRuleSet(rule, config.props));
  const advanced = query.advanced?.rules.filter((rule) => isRuleSet(rule, config.props)) ?? [];
  const matches = (rule: Rule, row: Row) => matchesRule(rule, row, config.props);

  const sorts = query.sorts.flatMap(({ key, direction }) => {
    const sort = config.sorts[key];
    return sort ? [{ key: sort.key, direction }] : [];
  });

  return rows
    .filter(
      (row) =>
        (search === "" || config.searchText(row).toLowerCase().includes(search)) &&
        rules.every((rule) => matches(rule, row)) &&
        (advanced.length === 0 ||
          (query.advanced?.join === "or"
            ? advanced.some((rule) => matches(rule, row))
            : advanced.every((rule) => matches(rule, row)))),
    )
    .map((row) => ({ row, keys: sorts.map((sort) => sort.key(row)) }))
    .sort((a, b) => {
      for (const [index, { direction }] of sorts.entries()) {
        const x = a.keys[index] ?? null;
        const y = b.keys[index] ?? null;
        if (x === y) continue;
        if (x === null) return 1;
        if (y === null) return -1;
        return x < y ? -direction : direction;
      }
      return 0;
    })
    .map(({ row }) => row);
}

export function groupRows<Row>(rows: readonly Row[], group: GridGroup<Row>) {
  const groups = new Map<string, { rank: number | string; label: string; rows: Row[] }>();
  for (const row of rows) {
    const { rank, label } = group.of(row);
    const existing = groups.get(label);
    if (existing) existing.rows.push(row);
    else groups.set(label, { rank, label, rows: [row] });
  }
  return [...groups.values()].sort((a, b) => (a.rank < b.rank ? -1 : a.rank > b.rank ? 1 : 0));
}

/** Whether the header arrow points up. */
export const pointsUp = (descending: boolean | undefined, direction: 1 | -1) =>
  direction > 0 !== Boolean(descending);

/** Filter options for the values, without repeats, A to Z. */
export const optionsOf = (values: readonly string[]) =>
  [...new Set(values)].sort((a, b) => a.localeCompare(b)).map((value) => [value, value] as const);
