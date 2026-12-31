"use client";

import type { KeyboardEvent, ReactNode } from "react";

export type TabsProps<T extends string> = {
  /** Accessible name for the tab list. */
  label: string;
  tabs: readonly {
    value: T;
    label: string;
    /** A number, or an element that shows it once it is known. */
    count?: ReactNode;
    disabled?: boolean;
    /** Shown on hover, e.g. why the tab is disabled. */
    title?: string;
  }[];
  value: T;
  onValueChange: (value: T) => void;
  /** `id` of the element the tabs switch. Give that element `role="tabpanel"` and a label. */
  panelId: string;
};

/** Underlined tabs with optional counts. Arrow keys, Home and End move between tabs. */
export function Tabs<T extends string>({
  label,
  tabs,
  value,
  onValueChange,
  panelId,
}: TabsProps<T>) {
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const enabled = tabs.filter((tab) => !tab.disabled);
    const current = enabled.findIndex((tab) => tab.value === value);
    const target = {
      ArrowRight: (current + 1) % enabled.length,
      ArrowLeft: (current - 1 + enabled.length) % enabled.length,
      Home: 0,
      End: enabled.length - 1,
    }[event.key];
    const next = target === undefined ? undefined : enabled[target];
    if (!next) return;

    event.preventDefault();
    onValueChange(next.value);
    event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[tabs.indexOf(next)]?.focus();
  };

  return (
    <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className="ix-tabs">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          role="tab"
          aria-selected={tab.value === value}
          aria-controls={panelId}
          tabIndex={tab.value === value ? 0 : -1}
          disabled={tab.disabled}
          title={tab.title}
          onClick={() => onValueChange(tab.value)}
        >
          {tab.label}
          {tab.count === undefined ? null : (
            <span>
              {typeof tab.count === "number" ? tab.count.toLocaleString("en-US") : tab.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
