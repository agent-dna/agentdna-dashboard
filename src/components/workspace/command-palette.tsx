"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import {
  createContext,
  type KeyboardEvent,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

import { useOverlayLayer } from "@/components/overlays/overlay-context";
import { Scrim } from "@/components/overlays/scrim";
import { Icon, type IconName } from "@/components/ui/icon";
import type { SearchResult } from "@/lib/api/search";
import { homeHref, intentsHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { searchWorkspace } from "./actions";

const SEARCH_DELAY = 150;

type Item = {
  group: SearchResult["group"] | "Commands";
  id: string;
  label: string;
  detail?: string;
  href: Route;
};

const icons: Record<Item["group"], IconName> = {
  Intents: "list",
  Agents: "agent",
  Services: "tool",
  Users: "users",
  Commands: "arrow",
};

const commands: readonly Item[] = [
  { label: "Show the last 24 hours", href: homeHref({ range: "24h" }) },
  { label: "Show the last 7 days", href: homeHref({ range: "7d" }) },
  { label: "Show the last 30 days", href: homeHref({ range: "30d" }) },
  { label: "Show intents with incidents", href: intentsHref({ filter: "threats" }) },
  { label: "Show incidents", href: "/incidents" as const },
].map((command) => ({ ...command, id: command.label, group: "Commands" as const }));

type PaletteApi = { toggle: () => void; isOpen: boolean };

const PaletteContext = createContext<PaletteApi | null>(null);

export function usePalette(): PaletteApi {
  const api = useContext(PaletteContext);
  if (!api) throw new Error("usePalette must be used inside <PaletteProvider>");
  return api;
}

export function PaletteProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const api = useMemo(() => ({ isOpen, toggle: () => setIsOpen((open) => !open) }), [isOpen]);
  return (
    <PaletteContext value={api}>
      {children}
      {isOpen ? <CommandPalette onClose={() => setIsOpen(false)} /> : null}
    </PaletteContext>
  );
}

/** ⌘K: finds intents, agents, tools and users, and runs commands. */
function CommandPalette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const [found, setFound] = useState<{ query: string; results: SearchResult[] | null }>();
  useOverlayLayer("palette", onClose);

  useEffect(() => {
    const previous = document.activeElement;
    inputRef.current?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);

  useEffect(() => {
    let isCurrent = true;
    const timer = setTimeout(
      () => {
        searchWorkspace(query).then(
          (results) => isCurrent && setFound({ query, results }),
          () => isCurrent && setFound({ query, results: null }),
        );
      },
      query ? SEARCH_DELAY : 0,
    );
    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  const text = query.trim().toLowerCase();
  const isSearching = found?.query !== query;
  const items: Item[] = [
    ...(found?.results ?? []),
    ...commands.filter(({ label }) => label.toLowerCase().includes(text)),
  ];

  const open = (item: Item | undefined) => {
    if (!item) return;
    onClose();
    router.push(item.href);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter") open(items[selected]);
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    setSelected(Math.max(0, Math.min(items.length - 1, selected + step)));
  };

  return createPortal(
    <>
      <Scrim zIndex={89} onClick={onClose} />
      <div className="palette" role="dialog" aria-modal="true" aria-label="Search">
        <div className="pin">
          <Icon name="search" />
          <input
            ref={inputRef}
            placeholder="Search agents, services, users, an intent ID, or type a command…"
            aria-label="Search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSelected(0);
            }}
            onKeyDown={onKeyDown}
          />
        </div>
        <div className="pres" aria-busy={isSearching}>
          {found?.results === null ? (
            <div className="empty">Search isn’t working right now. Try again.</div>
          ) : null}
          {items.map((item, index) => (
            <div key={`${item.group}-${item.id}`}>
              {item.group === items[index - 1]?.group ? null : (
                <div className="grp">{item.group}</div>
              )}
              <button
                ref={index === selected ? activeRef : undefined}
                type="button"
                className={cn("mi", index === selected && "active")}
                onClick={() => open(item)}
              >
                <Icon name={icons[item.group]} />
                <span className="txt">{item.label}</span>
                {item.detail ? <span className="sub">{item.detail}</span> : null}
              </button>
            </div>
          ))}
          {items.length === 0 && !isSearching && found?.results ? (
            <div className="empty">
              <b>No results for “{query}”</b>Try an agent, a service, a person or an intent ID.
            </div>
          ) : null}
        </div>
        <div className="pfoot">
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> to move
          </span>
          <span>
            <kbd>↵</kbd> to open
          </span>
          <span>
            <kbd>esc</kbd> to close
          </span>
        </div>
      </div>
    </>,
    document.body,
  );
}
