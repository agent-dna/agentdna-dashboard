import { describe, expect, it } from "vitest";

import {
  type GridQuery,
  groupRows,
  isRuleSet,
  newRule,
  pointsUp,
  queryRows,
  type Rule,
} from "./model";

type Row = { name: string; team: string; n: number | null };
const rows: Row[] = [
  { name: "Mail Agent", team: "Ops", n: 3 },
  { name: "Deploy Agent", team: "Eng", n: null },
  { name: "Code Agent", team: "Eng", n: 9 },
  { name: "File Agent", team: "Ops", n: 3 },
];
const config = {
  searchText: (row: Row) => `${row.name} ${row.team}`,
  props: {
    team: { type: "select", label: "Team", icon: "team", get: (r: Row) => [r.team], options: [] },
    name: { type: "text", label: "Name", icon: "text", get: (r: Row) => r.name },
    n: { type: "number", label: "Count", icon: "hash", get: (r: Row) => r.n ?? 0 },
  },
  sorts: {
    n: { label: "Count", icon: "hash", directions: ["Low", "High"], key: (r: Row) => r.n },
    name: { label: "Name", icon: "text", directions: ["A", "Z"], key: (r: Row) => r.name },
  },
} as const;
const query = (change: Partial<GridQuery> = {}): GridQuery => ({
  search: "",
  rules: [],
  advanced: null,
  sorts: [],
  ...change,
});
const rule = (prop: string, change: Partial<Rule>): Rule => ({
  ...newRule(1, prop, config.props),
  ...change,
});
const names = (q: GridQuery) => queryRows(rows, q, config).map((r) => r.name.split(" ")[0]);

describe("queryRows", () => {
  it("searches without case", () => {
    expect(names(query({ search: " ENG " }))).toEqual(["Deploy", "Code"]);
  });

  it("keeps empty keys last in both directions, and ties in their original order", () => {
    expect(names(query({ sorts: [{ key: "n", direction: 1 }] }))).toEqual([
      "Mail",
      "File",
      "Code",
      "Deploy",
    ]);
    expect(names(query({ sorts: [{ key: "n", direction: -1 }] }))).toEqual([
      "Code",
      "Mail",
      "File",
      "Deploy",
    ]);
  });

  it("uses the second sort for ties", () => {
    const sorts = [
      { key: "n", direction: 1 },
      { key: "name", direction: 1 },
    ] as const;
    expect(names(query({ sorts }))).toEqual(["File", "Mail", "Code", "Deploy"]);
  });

  it("applies select, text and number rules", () => {
    expect(names(query({ rules: [rule("team", { values: ["Ops"] })] }))).toEqual(["Mail", "File"]);
    expect(names(query({ rules: [rule("team", { op: "not", values: ["Ops"] })] }))).toEqual([
      "Deploy",
      "Code",
    ]);
    expect(names(query({ rules: [rule("name", { op: "nhas", text: "e a" })] }))).toEqual([
      "Mail",
      "Deploy",
    ]);
    expect(names(query({ rules: [rule("n", { op: "gt", text: "3" })] }))).toEqual(["Code"]);
  });

  it("ignores rules without a value", () => {
    expect(isRuleSet(rule("n", { text: "abc" }), config.props)).toBe(false);
    expect(names(query({ rules: [rule("team", {}), rule("n", { text: "" })] }))).toHaveLength(4);
  });

  it("joins advanced rules with and / or", () => {
    const rules = [rule("team", { values: ["Eng"] }), rule("n", { op: "eq", text: "3" })];
    expect(names(query({ advanced: { join: "and", rules } }))).toEqual([]);
    expect(names(query({ advanced: { join: "or", rules } }))).toHaveLength(4);
  });
});

it("groups rows by rank", () => {
  const groups = groupRows(rows, {
    label: "Team",
    of: (r) => ({ rank: r.team === "Ops" ? 0 : 1, label: r.team }),
  });
  expect(groups.map((g) => [g.label, g.rows.length])).toEqual([
    ["Ops", 2],
    ["Eng", 2],
  ]);
});

it("points the arrow down for a descending first direction", () => {
  expect(pointsUp(true, 1)).toBe(false);
  expect(pointsUp(true, -1)).toBe(true);
  expect(pointsUp(undefined, 1)).toBe(true);
});
