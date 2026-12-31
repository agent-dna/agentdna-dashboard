"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";

import { Icon } from "@/components/ui/icon";
import type { AppListItem } from "@/lib/api/apps";
import { formatCount, formatNumber } from "@/lib/format";
import { appHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { type AppSort, defaultSort, listApps, trustLabels } from "../_lib/app-list";
import { AppTile } from "./app-tile";

const sortHeaders = [
  { key: "name", label: "App" },
  { key: "credentials", label: "Credentials" },
] as const;

/** The apps, with search and two sorts. ↑ and ↓ move through them, `/` goes to the search. */
export function AppList({ apps }: { apps: readonly AppListItem[] }) {
  const router = useRouter();
  const params = useParams<{ name?: string }>();
  const linkedSearch = useSearchParams().get("q");
  const [search, setSearch] = useState(linkedSearch ?? "");
  const [lastLinked, setLastLinked] = useState(linkedSearch);
  if (linkedSearch !== lastLinked) {
    setLastLinked(linkedSearch);
    // Opening an app drops `q` from the URL, but the search stays.
    if (linkedSearch !== null) setSearch(linkedSearch);
  }
  const [sort, setSort] = useState<AppSort>(defaultSort);
  const inputRef = useRef<HTMLInputElement>(null);
  const rows = useRef(new Map<string, HTMLAnchorElement>());

  const listed = listApps(apps, search, sort);
  const current = params.name
    ? decodeURIComponent(params.name)
    : listApps(apps, "", defaultSort)[0]?.id;
  /** Tab reaches the chosen app, or the first one when the search hides it. */
  const tabStop = listed.some((app) => app.id === current) ? current : listed[0]?.id;

  const open = (app: AppListItem | undefined, focus = false) => {
    if (!app) return;
    router.replace(appHref(app.id), { scroll: false });
    const row = rows.current.get(app.id);
    row?.scrollIntoView({ block: "nearest" });
    if (focus) row?.focus({ preventScroll: true });
  };

  // An app opened by its link may be far down the list.
  useEffect(() => {
    if (current !== undefined) rows.current.get(current)?.scrollIntoView({ block: "nearest" });
  }, [current]);

  // In the capture phase, so the table on the right doesn't take "/" for its own search.
  useEffect(() => {
    const focusSearch = (event: globalThis.KeyboardEvent) => {
      const { target } = event;
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      if (
        target instanceof Element &&
        target.closest("input, textarea, select, [contenteditable], [role=dialog]")
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      inputRef.current?.focus();
    };
    document.addEventListener("keydown", focusSearch, true);
    return () => document.removeEventListener("keydown", focusSearch, true);
  }, []);

  const onSearchKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") open(listed[0]);
    else if (event.key === "ArrowDown") open(listed[0], true);
    else if (event.key === "Escape") {
      if (search) setSearch("");
      else event.currentTarget.blur();
    } else return;
    event.preventDefault();
  };

  const onRowKey = (event: KeyboardEvent, index: number) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    open(listed[index + step], true);
  };

  return (
    <section className="apx-left" aria-label="Apps">
      <label className="apx-find">
        <Icon name="search" />
        <input
          ref={inputRef}
          type="text"
          placeholder="Search apps"
          aria-label="Search apps"
          aria-keyshortcuts="/"
          autoComplete="off"
          spellCheck={false}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          onKeyDown={onSearchKey}
        />
        <kbd aria-hidden="true">/</kbd>
      </label>
      <div className="apx-lh">
        {sortHeaders.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            aria-pressed={sort.key === key}
            onClick={() =>
              setSort({ key, direction: sort.key === key && sort.direction === 1 ? -1 : 1 })
            }
          >
            {label}
            {sort.key === key ? (
              <i>
                <Icon name="chevD" className={cn(sort.direction === -1 && "up")} />
              </i>
            ) : null}
          </button>
        ))}
      </div>
      <div className="apx-list" role="listbox" aria-label="Apps">
        {listed.length ? (
          listed.map((app, index) => (
            <Link
              key={app.id}
              ref={(element) => {
                if (element) rows.current.set(app.id, element);
                else rows.current.delete(app.id);
              }}
              href={appHref(app.id)}
              replace
              scroll={false}
              className="apx-row"
              role="option"
              aria-selected={app.id === current}
              tabIndex={app.id === tabStop ? 0 : -1}
              onKeyDown={(event) => onRowKey(event, index)}
            >
              <AppTile name={app.name} host={app.host} />
              <span className="ct">
                <b>{app.name}</b>
                <em>{app.host}</em>
              </span>
              {app.trust === "Trusted" ? null : (
                <span className="tag">{trustLabels[app.trust]}</span>
              )}
              <span className={cn("v", !app.credentialCount && "none")}>
                {formatNumber(app.credentialCount)}
              </span>
            </Link>
          ))
        ) : apps.length === 0 ? (
          <p className="apx-no">No agent has called an app yet.</p>
        ) : (
          <p className="apx-no">No app matches “{search}”.</p>
        )}
      </div>
      <p className="apx-lf" aria-live="polite">
        {listed.length === apps.length
          ? formatCount(apps.length, "app")
          : `${formatNumber(listed.length)} of ${formatCount(apps.length, "app")}`}
      </p>
    </section>
  );
}
