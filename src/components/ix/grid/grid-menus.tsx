"use client";

import { type ReactNode, type PointerEvent as ReactPointerEvent, useRef, useState } from "react";

import { Icon, type IconName } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

import {
  type AdvancedFilter,
  newRule,
  OPERATORS,
  type Operator,
  type PropMap,
  type Rule,
  type SortMap,
  type SortState,
} from "./model";

type SelectProps<T extends string> = {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
};

function Select<T extends string>({ label, value, options, onChange }: SelectProps<T>) {
  return (
    <span className="nx-sel">
      <select
        aria-label={label}
        value={value}
        onChange={(event) => {
          const picked = options.find(([key]) => key === event.target.value);
          if (picked) onChange(picked[0]);
        }}
      >
        {options.map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
      <Icon family="ix-i" name="chevD" />
    </span>
  );
}

type MenuItem = { key: string; label: string; icon: IconName; hint?: string };

/** Search box over a list of properties. */
function PropertyMenu({
  label,
  placeholder,
  items,
  onPick,
}: {
  label: string;
  placeholder: string;
  items: readonly MenuItem[];
  onPick: (key: string) => void;
}) {
  const [search, setSearch] = useState("");
  const shown = items.filter((item) => item.label.toLowerCase().includes(search.toLowerCase()));
  return (
    <>
      <label className="ix-ps">
        <Icon family="ix-i" name="search" />
        <input
          autoFocus
          aria-label={label}
          placeholder={placeholder}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </label>
      <div className="ix-opts">
        {shown.map((item) => (
          <button key={item.key} type="button" onClick={() => onPick(item.key)}>
            <Icon family="ix-i" name={item.icon} />
            <span className="nm">{item.label}</span>
            {item.hint ? <span className="ct">{item.hint}</span> : null}
          </button>
        ))}
      </div>
    </>
  );
}

function MenuButton({
  icon,
  hint,
  children,
  ...props
}: {
  icon: IconName;
  hint?: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" {...props}>
      <Icon family="ix-i" name={icon} />
      <span className="nm">{children}</span>
      {hint ? <span className="ct">{hint}</span> : null}
    </button>
  );
}

export function FilterMenu<Row>({
  props,
  rules,
  onPick,
  onAdvanced,
}: {
  props: PropMap<Row>;
  rules: readonly Rule[];
  onPick: (prop: string) => void;
  onAdvanced: () => void;
}) {
  return (
    <>
      <PropertyMenu
        label="Filter by property"
        placeholder="Filter by…"
        items={Object.entries(props).map(([key, { label, icon }]) => ({
          key,
          label,
          icon,
          hint: rules.some((rule) => rule.prop === key) ? "in use" : undefined,
        }))}
        onPick={onPick}
      />
      <hr />
      <MenuButton icon="plus" hint="And / Or rules" onClick={onAdvanced}>
        Add advanced filter
      </MenuButton>
    </>
  );
}

/** Value of one filter: options to tick, or a text or number to type. */
export function RuleMenu<Row>({
  rule,
  props,
  rows,
  onChange,
  onDelete,
}: {
  rule: Rule;
  props: PropMap<Row>;
  rows: readonly Row[];
  onChange: (rule: Rule) => void;
  onDelete: () => void;
}) {
  const [search, setSearch] = useState("");
  const prop = props[rule.prop];
  if (!prop) return null;

  let body: ReactNode;
  if (prop.type === "select") {
    const { get, options } = prop;
    const labels = new Map(options);
    const tag =
      prop.tag ?? ((_value: string, label: string) => <span className="nm">{label}</span>);
    const toggle = (value: string) =>
      onChange({
        ...rule,
        values: rule.values.includes(value)
          ? rule.values.filter((other) => other !== value)
          : [...rule.values, value],
      });
    const shown = options.filter(([, label]) => label.toLowerCase().includes(search.toLowerCase()));
    body = (
      <>
        <div className="nx-tokens">
          {rule.values.map((value) => (
            <span key={value} className="nx-tok">
              {tag(value, labels.get(value) ?? value)}
              <button
                type="button"
                aria-label={`Remove ${labels.get(value) ?? value}`}
                onClick={() => toggle(value)}
              >
                <Icon family="ix-i" name="x" />
              </button>
            </span>
          ))}
          <input
            autoFocus
            className="nx-tq"
            aria-label="Search options"
            placeholder={rule.values.length ? "" : "Search for an option…"}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Backspace" && !search && rule.values.length)
                onChange({ ...rule, values: rule.values.slice(0, -1) });
            }}
          />
        </div>
        <div className="ix-opts">
          {shown.length ? (
            shown.map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={rule.values.includes(value)}
                onClick={() => toggle(value)}
              >
                <span className="ix-cb">
                  <Icon family="ix-i" name="check" />
                </span>
                {tag(value, label)}
                <span className="ct">
                  {rows.filter((row) => get(row).includes(value)).length.toLocaleString("en-US")}
                </span>
              </button>
            ))
          ) : (
            <p className="nx-none">No options</p>
          )}
        </div>
      </>
    );
  } else {
    body = (
      <div className="nx-val">
        <input
          autoFocus
          className="nx-in"
          aria-label="Value"
          placeholder={prop.placeholder ?? "Type a value…"}
          {...(prop.type === "number" && { type: "number", step: "any" })}
          value={rule.text}
          onChange={(event) => onChange({ ...rule, text: event.target.value })}
        />
      </div>
    );
  }

  return (
    <>
      <div className="nx-ph">
        <Icon family="ix-i" name={prop.icon} />
        <span>{prop.label}</span>
        <Select<Operator>
          label="Condition"
          value={rule.op}
          options={OPERATORS[prop.type]}
          onChange={(op) => onChange({ ...rule, op })}
        />
        <span className="sp" />
      </div>
      {body}
      <hr />
      <MenuButton icon="trash" onClick={onDelete}>
        Delete filter
      </MenuButton>
    </>
  );
}

/** Rules joined by And / Or. `null` deletes the filter. */
export function AdvancedMenu<Row>({
  filter,
  props,
  nextId,
  onChange,
}: {
  filter: AdvancedFilter;
  props: PropMap<Row>;
  nextId: () => number;
  onChange: (filter: AdvancedFilter | null) => void;
}) {
  const propOptions = Object.entries(props).map(([key, { label }]) => [key, label] as const);
  const setRule = (rule: Rule) =>
    onChange({
      ...filter,
      rules: filter.rules.map((other) => (other.id === rule.id ? rule : other)),
    });
  const remove = (id: number) => {
    const rules = filter.rules.filter((rule) => rule.id !== id);
    onChange(rules.length ? { ...filter, rules } : null);
  };

  return (
    <>
      <div className="nx-rules">
        {filter.rules.map((rule, index) => {
          const prop = props[rule.prop];
          if (!prop) return null;
          return (
            <div key={rule.id} className="nx-rule">
              {index === 1 ? (
                <Select
                  label="And or Or"
                  value={filter.join}
                  options={[
                    ["and", "And"],
                    ["or", "Or"],
                  ]}
                  onChange={(join) => onChange({ ...filter, join })}
                />
              ) : (
                <span className="nx-where">
                  {index === 0 ? "Where" : filter.join === "or" ? "Or" : "And"}
                </span>
              )}
              <Select
                label="Property"
                value={rule.prop}
                options={propOptions}
                onChange={(key) => setRule(newRule(rule.id, key, props))}
              />
              <Select<Operator>
                label="Condition"
                value={rule.op}
                options={OPERATORS[prop.type]}
                onChange={(op) => setRule({ ...rule, op })}
              />
              {prop.type === "select" ? (
                <Select
                  label="Value"
                  value={rule.values[0] ?? ""}
                  options={[["", "Select an option"], ...prop.options]}
                  onChange={(value) => setRule({ ...rule, values: value ? [value] : [] })}
                />
              ) : (
                <input
                  className="nx-in"
                  aria-label="Value"
                  placeholder="Value"
                  {...(prop.type === "number" && { type: "number", step: "any" })}
                  value={rule.text}
                  onChange={(event) => setRule({ ...rule, text: event.target.value })}
                />
              )}
              <button
                type="button"
                className="nx-x"
                aria-label="Delete rule"
                title="Delete rule"
                onClick={() => remove(rule.id)}
              >
                <Icon family="ix-i" name="trash" />
              </button>
            </div>
          );
        })}
      </div>
      <MenuButton
        icon="plus"
        onClick={() =>
          onChange({
            ...filter,
            rules: [...filter.rules, newRule(nextId(), propOptions[0]?.[0] ?? "", props)],
          })
        }
      >
        Add filter rule
      </MenuButton>
      <MenuButton icon="trash" onClick={() => onChange(null)}>
        Delete filter
      </MenuButton>
    </>
  );
}

/** The table's sorts, first one first. Drag a grip to reorder them. */
export function SortMenu<Row>({
  sorts,
  options,
  onChange,
  onClear,
}: {
  sorts: readonly SortState[];
  options: SortMap<Row>;
  onChange: (sorts: readonly SortState[]) => void;
  onClear: () => void;
}) {
  const [isAdding, setIsAdding] = useState(false);
  const rowRefs = useRef(new Map<string, HTMLDivElement>());
  const [lifted, setLifted] = useState<string>();
  const isUsed = (key: string) => sorts.some((sort) => sort.key === key);

  if (isAdding || sorts.length === 0) {
    return (
      <PropertyMenu
        label="Sort by property"
        placeholder="Sort by…"
        items={Object.entries(options)
          .filter(([key]) => !isUsed(key))
          .map(([key, { label, icon }]) => ({ key, label, icon }))}
        onPick={(key) => {
          setIsAdding(false);
          onChange([...sorts, { key, direction: 1 }]);
        }}
      />
    );
  }

  const onGrip = (event: ReactPointerEvent, from: number) => {
    event.preventDefault();
    const rows = sorts.map((sort) => rowRefs.current.get(sort.key));
    const step = (rows[from]?.offsetHeight ?? 32) + 6;
    const startY = event.clientY;
    const listeners = new AbortController();
    let to = from;
    setLifted(sorts[from]?.key);

    const move = (pointer: PointerEvent) => {
      const distance = pointer.clientY - startY;
      to = Math.max(0, Math.min(rows.length - 1, from + Math.round(distance / step)));
      rows.forEach((row, index) => {
        if (!row) return;
        let shift = 0;
        if (index === from) shift = distance;
        else if (index > from && index <= to) shift = -step;
        else if (index < from && index >= to) shift = step;
        row.style.transform = shift ? `translate3d(0, ${shift}px, 0)` : "";
      });
    };
    const end = (isReleased: boolean) => {
      listeners.abort();
      for (const row of rows) if (row) row.style.transform = "";
      setLifted(undefined);
      const sort = sorts[from];
      if (isReleased && sort && to !== from)
        onChange(sorts.toSpliced(from, 1).toSpliced(to, 0, sort));
    };
    const { signal } = listeners;
    window.addEventListener("pointermove", move, { signal });
    window.addEventListener("pointerup", () => end(true), { signal });
    window.addEventListener("pointercancel", () => end(false), { signal });
  };

  return (
    <>
      <div className="nx-sorts">
        {sorts.map((sort, index) => {
          const option = options[sort.key];
          if (!option) return null;
          return (
            <div
              key={sort.key}
              ref={(element) => {
                if (element) rowRefs.current.set(sort.key, element);
                return () => void rowRefs.current.delete(sort.key);
              }}
              className={cn("nx-srow", lifted === sort.key && "lift")}
            >
              <span
                className="nx-grip"
                title="Drag to reorder"
                onPointerDown={(event) => onGrip(event, index)}
              >
                <Icon family="ix-i" name="grip" />
              </span>
              <Select
                label="Property"
                value={sort.key}
                options={Object.entries(options)
                  .filter(([key]) => key === sort.key || !isUsed(key))
                  .map(([key, { label }]) => [key, label] as const)}
                onChange={(key) => onChange(sorts.with(index, { key, direction: 1 }))}
              />
              <Select
                label="Direction"
                value={sort.direction === 1 ? "1" : "-1"}
                options={[
                  ["1", option.directions[0]],
                  ["-1", option.directions[1]],
                ]}
                onChange={(value) =>
                  onChange(sorts.with(index, { ...sort, direction: value === "1" ? 1 : -1 }))
                }
              />
              <button
                type="button"
                className="nx-x"
                aria-label="Remove sort"
                onClick={() => onChange(sorts.toSpliced(index, 1))}
              >
                <Icon family="ix-i" name="x" />
              </button>
            </div>
          );
        })}
      </div>
      <MenuButton
        icon="plus"
        disabled={sorts.length >= Object.keys(options).length}
        onClick={() => setIsAdding(true)}
      >
        Add sort
      </MenuButton>
      <MenuButton icon="trash" onClick={onClear}>
        Delete sort
      </MenuButton>
    </>
  );
}
