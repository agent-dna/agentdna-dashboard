import type { ReactNode } from "react";

import { PopoverHeading, PopoverOption } from "@/components/ix/popover";

import {
  defaultView,
  hideColumn,
  type HideableColumn,
  layoutNames,
  setTableView,
  showColumn,
  type TableView,
  useTableView,
} from "./use-table-view";

const bar = (width: number) => <i style={{ width }} />;

const layouts: {
  id: TableView["layout"];
  description: string;
  preview: ReactNode;
}[] = [
  {
    id: "apps",
    description: "Logos, then the prompt. Good for spotting which apps are involved.",
    preview: (
      <>
        <span className="lg" />
        <span className="lg" />
        {bar(40)}
        <span className="cd l" />
      </>
    ),
  },
  {
    id: "code",
    description: "Incident code, then the prompt. Good for triaging by severity.",
    preview: (
      <>
        <span className="cd" />
        {bar(40)}
        <span className="lg" />
      </>
    ),
  },
  {
    id: "classic",
    description: "The previous list: prompt over its code, compact app icons.",
    preview: (
      <>
        <span className="st">
          {bar(36)}
          <span className="cd sm" />
        </span>
        <span className="lg" />
      </>
    ),
  },
];

const columns: { id: HideableColumn; label: string }[] = [
  { id: "prompt", label: "Prompt" },
  { id: "n", label: "# Interactions" },
  { id: "result", label: "Result" },
  { id: "code", label: "Code" },
  { id: "by", label: "Created by" },
  { id: "time", label: "When" },
];

const densities = [
  { id: "comfortable", label: "Comfortable" },
  { id: "compact", label: "Compact" },
] as const;

/** Contents of the pencil menu: layout, visible columns and row height. */
export function EditView({ close }: { close: () => void }) {
  const view = useTableView();

  const toggleColumn = (id: HideableColumn) =>
    view.hidden.includes(id) ? showColumn(id) : hideColumn(id);

  return (
    <>
      <PopoverHeading>
        Layout
        <span className="kb">
          <kbd>V</kbd> to cycle
        </span>
      </PopoverHeading>
      <div className="lays">
        {layouts.map(({ id, description, preview }) => (
          <button
            key={id}
            type="button"
            className="lay"
            aria-pressed={view.layout === id}
            onClick={() => setTableView({ layout: id })}
          >
            <span className="pv">{preview}</span>
            <b>{layoutNames[id]}</b>
            <em>{description}</em>
          </button>
        ))}
      </div>
      <div className="tbo" inert={view.layout === "classic"}>
        <PopoverHeading>Columns</PopoverHeading>
        {columns.map(({ id, label }) => (
          <PopoverOption
            key={id}
            kind="checkbox"
            selected={!view.hidden.includes(id)}
            onClick={() => toggleColumn(id)}
          >
            {label}
          </PopoverOption>
        ))}
        <PopoverHeading>Row height</PopoverHeading>
        <div className="dens">
          {densities.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={view.density === id}
              onClick={() => setTableView({ density: id })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <hr />
      <button
        type="button"
        onClick={() => {
          setTableView(defaultView);
          close();
        }}
      >
        Reset view
      </button>
    </>
  );
}
