"use client";

import type { ReactNode } from "react";

import { Icon, type IconName } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

export type SegmentedOption<T extends string> = {
  value: T;
  label: string;
  icon?: IconName;
};

export type SegmentedProps<T extends string> = {
  /** Accessible name for the group, e.g. "Date range". */
  label: string;
  options: readonly SegmentedOption<T>[];
  /** The pressed option. `null` when none is, e.g. while a custom range from `children` is on. */
  value: T | null;
  onChange: (value: T) => void;
  /** `"sm"`: the smaller `.seg.sm`. */
  size?: "sm";
  /** Extra buttons after the options, e.g. Home's "Custom" range button. */
  children?: ReactNode;
  className?: string;
};

/**
 * `.seg` from `styles.css`: a row of toggle buttons where one is pressed (`aria-pressed`), e.g. the
 * 24h / 7d / 30d range.
 */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  size,
  children,
  className,
}: SegmentedProps<T>) {
  return (
    <div className={cn("seg", size, className)} role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.icon ? <Icon name={option.icon} /> : null}
          {option.label}
        </button>
      ))}
      {children}
    </div>
  );
}
