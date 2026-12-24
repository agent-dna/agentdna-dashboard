"use client";

import { type ComponentProps, useEffect, useRef } from "react";

import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

export type SearchInputProps = Omit<
  ComponentProps<"input">,
  "type" | "value" | "defaultValue" | "onChange" | "aria-label" | "ref"
> & {
  /** Accessible name; also the placeholder unless one is given. */
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  /** A single key that focuses the field from anywhere on the page, e.g. "/". Use it once per page. */
  shortcut?: string;
};

function isTyping(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.matches("input, textarea, select"))
  );
}

/** Search field. Escape clears the text, or leaves the field when it is already empty. */
export function SearchInput({
  label,
  value,
  onValueChange,
  shortcut,
  placeholder = label,
  className,
  onKeyDown,
  ...props
}: SearchInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!shortcut) return;

    const focusOnShortcut = (event: KeyboardEvent) => {
      if (event.key !== shortcut || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTyping(event.target)) return;
      event.preventDefault();
      inputRef.current?.focus();
    };

    document.addEventListener("keydown", focusOnShortcut);
    return () => document.removeEventListener("keydown", focusOnShortcut);
  }, [shortcut]);

  return (
    <label className={cn("ix-search", className)}>
      <Icon family="ix-i" name="search" />
      <input
        ref={inputRef}
        type="search"
        aria-label={label}
        aria-keyshortcuts={shortcut}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.defaultPrevented || event.key !== "Escape") return;
          event.preventDefault();
          if (value) onValueChange("");
          else event.currentTarget.blur();
        }}
        className="[&::-webkit-search-cancel-button]:hidden"
        {...props}
      />
      {shortcut ? <kbd aria-hidden="true">{shortcut}</kbd> : null}
    </label>
  );
}
