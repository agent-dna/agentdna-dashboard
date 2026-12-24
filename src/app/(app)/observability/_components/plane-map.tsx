"use client";

import {
  type CSSProperties,
  memo,
  type ReactNode,
  type Ref,
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";

import { Icon } from "@/components/ui/icon";
import type { AgentFlow, GraphRun } from "@/lib/api/observability";
import { formatCount, formatNumber, formatTimeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

import {
  drawnLinks,
  type Graph,
  type Highlight,
  highlightOf,
  type Loaded,
  nodesIn,
  type Role,
  rolesFrom,
  type Selection,
  sourcesOfRun,
  subtitleOf,
} from "../_lib/graph";
import {
  type Column,
  contentHeight,
  isInView,
  layouts,
  lineBetween,
  LIST_GUTTER,
  LIST_HEIGHT,
  LIST_TOP,
  type Place,
  PLANE_HEIGHT,
  PLANE_WIDTH,
  type PlaneId,
  planeId,
  ROW_HEIGHT,
  rowY,
  scaleFor,
  type Scrolls,
  type Span,
} from "../_lib/layout";
import { NodeFace } from "./node-face";
import type { Loadable } from "./use-loaded";

const outcomes = {
  allowed: { label: "Allowed", color: undefined },
  elevated: { label: "High risk", color: "var(--risk-m)" },
  flagged: { label: "Flagged", color: "var(--risk-c)" },
} as const;

const placeholders = {
  idle: {
    title: "Intents appear here",
    text: "Pick a user and an agent. A peer agent or an app narrows them down.",
  },
  loading: { title: "Loading intents…", text: "" },
  failed: { title: "Couldn’t load the intents", text: "Pick the path again to retry." },
  done: { title: "No intents on this path", text: "" },
} as const;

type PlaneMapProps = {
  graph: Graph;
  selection: Selection;
  loaded: Loaded;
  flow: Loadable<AgentFlow>;
  runs: Loadable<{ total: number; runs: GraphRun[] }>;
  now: number;
  onPick: (role: Role, id: string) => void;
  onRun: (id: string) => void;
};

/** Five columns with a line for every link between them. Each column scrolls on its own. */
export function PlaneMap({
  graph,
  selection,
  loaded,
  flow,
  runs: intents,
  now,
  onPick,
  onRun,
}: PlaneMapProps) {
  const { start, picks, runId } = selection;
  const roles = rolesFrom[start];
  const layout = layouts[start];
  const highlight = useMemo(
    () => highlightOf(graph, selection, loaded),
    [graph, selection, loaded],
  );

  const wrapRef = useRef<HTMLDivElement>(null);
  const lists = useRef(new Map<Role, HTMLElement>());
  /** The column that was clicked stays where it is. */
  const clicked = useRef<Role | null>(null);

  // ---- The canvas has a fixed size and shrinks as a whole on a narrow screen ----
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const measure = () => setScale(scaleFor(wrap.clientWidth));
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, []);

  // ---- Scrolling ----
  /** What a column lists. When that changes, its list is a new one that starts at the top. */
  const listKeys: Record<Column, string> = {
    user: "all",
    agent: "all",
    app: "all",
    peer: `${picks[start]}|${picks.agent}`,
    intent: roles.map((role) => picks[role]).join("|"),
  };
  const [scrolled, setScrolled] = useState<Partial<Record<Column, { key: string; top: number }>>>(
    {},
  );
  const scrollOf = (column: Column) => {
    const state = scrolled[column];
    return state?.key === listKeys[column] ? state.top : 0;
  };
  const scrolls: Scrolls = {
    user: scrollOf("user"),
    agent: scrollOf("agent"),
    peer: scrollOf("peer"),
    app: scrollOf("app"),
    intent: scrollOf("intent"),
  };
  // Rendered at once: otherwise the lines follow a frame after the cards.
  const [onScroll] = useState(
    () => (column: Column, key: string, top: number) =>
      flushSync(() => setScrolled((state) => ({ ...state, [column]: { key, top } }))),
  );

  // ---- Where the cards are, and the lines between them ----
  const places = useMemo(() => {
    const all = new Map<PlaneId, Place>();
    for (const role of roles)
      nodesIn(graph, role, loaded.flow).forEach((node, index) =>
        all.set(planeId(role, node.id), { column: role, y: rowY(index) }),
      );
    intents.data?.runs.forEach((run, index) =>
      all.set(planeId("intent", run.id), { column: "intent", y: rowY(index) }),
    );
    return all;
  }, [graph, roles, loaded.flow, intents.data]);

  /** `isLit`: `null` when nothing is highlighted. */
  const links = useMemo(
    () => [
      ...drawnLinks(graph, selection, loaded.flow).map(({ key, count, left, right }) => ({
        key: `${right.role}|${key}`,
        from: planeId(left.role, left.id),
        to: planeId(right.role, right.id),
        isLit: highlight.links?.has(key) ?? null,
        count,
      })),
      ...(intents.data?.runs ?? []).flatMap((run) =>
        sourcesOfRun(graph, selection, run).map(({ role, id }) => ({
          key: `intent|${role}|${id}>${run.id}`,
          from: planeId(role, id),
          to: planeId("intent", run.id),
          isLit: runId === null || runId === run.id,
          count: undefined,
        })),
      ),
    ],
    [graph, selection, loaded.flow, highlight, intents.data, runId],
  );
  // Not kept between renders: they follow every scroll.
  const lines = links.flatMap(({ key, from, to, isLit, count }) => {
    const left = places.get(from);
    const right = places.get(to);
    if (!left || !right) return [];
    return [{ key, isLit, count, ...lineBetween(layout, left, right, scrolls) }];
  });

  // ---- Bring as much of the path into view as fits in each of the other columns ----
  const showPath = useEffectEvent(() => {
    if (!highlight.links) return;
    for (const role of roles) {
      const list = lists.current.get(role);
      if (!list || role === clicked.current) continue;
      const lit = nodesIn(graph, role, loaded.flow)
        .filter((node) => highlight.isLit(role, node.id))
        .flatMap((node) => places.get(planeId(role, node.id)) ?? []);
      if (!lit.length || lit.some((place) => isInView(place, scrolls))) continue;
      const tops = lit.map(({ y }) => y - ROW_HEIGHT / 2);
      const fitFrom = (top: number) =>
        tops.filter((other) => other >= top && other + ROW_HEIGHT <= top + LIST_HEIGHT).length;
      const best = tops.reduce((a, b) => (fitFrom(b) > fitFrom(a) ? b : a));
      list.scrollTo({ top: best - LIST_GUTTER, behavior: "smooth" });
    }
    clicked.current = null;
  });
  useEffect(() => {
    showPath();
  }, [highlight]);

  const intentText = () => {
    if (!intents.data) return "Shown for the picked user and agent";
    const { total, runs } = intents.data;
    return total > runs.length
      ? `The latest ${formatNumber(runs.length)} of ${formatCount(total, "intent")}`
      : formatCount(total, "intent");
  };
  const peerText = () => {
    const other = start === "user" ? "a user" : "an app";
    if (flow.state === "idle") return `Pick ${other} and an agent`;
    if (flow.state === "loading") return "Loading…";
    if (flow.state === "failed")
      return flow.isForbidden ? "Your account can’t see them" : "Couldn’t load them";
    const agent = picks.agent && graph.node(picks.agent);
    return flow.data.peers.length && agent ? `Worked with ${agent.name}` : "It worked alone";
  };
  const headerOf = (column: Column): [title: string, text: string] => {
    switch (column) {
      case "user":
        return ["User", `Who initiated · ${graph.totals.users}`];
      case "agent":
        return ["Agent", start === "user" ? "Which agent acted" : "Agents asked first"];
      case "peer":
        return ["Peer agents", peerText()];
      case "app":
        return ["App", "What was accessed"];
      case "intent":
        return ["Intent", intentText()];
    }
  };

  const [intentLeft, intentRight] = layout.spans.intent;

  return (
    <div
      ref={wrapRef}
      className="obs-wrap"
      style={{ height: Math.round(PLANE_HEIGHT * scale + 40) }}
    >
      {/* Titles, lines, counts and lists are all direct children, so they share its coordinates. */}
      <div
        className="obs-canvas"
        style={{ width: PLANE_WIDTH, height: PLANE_HEIGHT, transform: `scale(${scale})` }}
      >
        {layout.order.map((column, index) => {
          const [title, text] = headerOf(column);
          const [left, right] = layout.spans[column];
          return (
            <div
              key={column}
              className="obs-hd"
              style={{ left, width: right - left }}
              aria-live={column === "intent" ? "polite" : undefined}
            >
              <b>
                0{index + 1} · {title}
              </b>
              <em title={text}>{text}</em>
            </div>
          );
        })}

        <svg className="obs-ln" width={PLANE_WIDTH} height={PLANE_HEIGHT} aria-hidden="true">
          {lines.map(({ key, isLit, isInView: isShown, d }) => (
            <path
              key={key}
              className={cn(isLit && "lit", isLit === false && "off", !isShown && "far")}
              d={d}
            />
          ))}
        </svg>
        {lines.map(({ key, isLit, isInView: isShown, count, x, y }) => {
          // Lines to intents have no count.
          if (count === undefined || !isShown) return null;
          // Small numbers are a dot until their path is picked.
          const text = count && (count >= 10 || isLit) ? formatNumber(count) : "";
          return (
            <span
              key={key}
              className={cn("obs-n", !text && "o", isLit && "lit", isLit === false && "off")}
              style={{ left: x, top: y }}
              aria-hidden="true"
            >
              {text}
            </span>
          );
        })}

        {roles.map((role) => (
          <NodeList
            key={`${role}|${listKeys[role]}`}
            lists={lists}
            role={role}
            title={headerOf(role)[0]}
            span={layout.spans[role]}
            listKey={listKeys[role]}
            graph={graph}
            flow={loaded.flow}
            picked={picks[role]}
            highlight={highlight}
            onScroll={onScroll}
            clicked={clicked}
            onPick={onPick}
          />
        ))}

        {intents.data?.runs.length ? (
          <PlaneList
            key={`intent|${listKeys.intent}`}
            column="intent"
            title="Intent"
            span={layout.spans.intent}
            rows={intents.data.runs.length}
            listKey={listKeys.intent}
            onScroll={onScroll}
          >
            {intents.data.runs.map((run, index) => {
              const { label, color } = outcomes[run.outcome];
              const isOpen = runId === run.id;
              return (
                <button
                  key={run.id}
                  type="button"
                  className={cn("obc run", runId !== null && !isOpen && "off", isOpen && "sel")}
                  style={rowStyle(index, layout.spans.intent)}
                  aria-pressed={isOpen}
                  onClick={() => onRun(run.id)}
                >
                  <b title={run.prompt}>{run.prompt}</b>
                  <em style={{ color }}>
                    <s style={{ background: color }} />
                    {label} · {formatTimeAgo(run.startedAt, now)}
                  </em>
                </button>
              );
            })}
          </PlaneList>
        ) : (
          <div
            className="obs-ph"
            aria-live="polite"
            style={{
              left: intentLeft,
              top: LIST_TOP + LIST_GUTTER,
              width: intentRight - intentLeft,
              height: LIST_HEIGHT - 2 * LIST_GUTTER,
            }}
          >
            <Icon name="spark" />
            <b>{placeholders[intents.state].title}</b>
            <span>
              {intents.state === "failed" && intents.isForbidden
                ? "You can only see your own intents."
                : placeholders[intents.state].text}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

const rowStyle = (index: number, [left, right]: Span): CSSProperties => ({
  left: LIST_GUTTER,
  top: rowY(index) - ROW_HEIGHT / 2,
  width: right - left,
  height: ROW_HEIGHT,
});

type OnScroll = (column: Column, key: string, top: number) => void;

/** One column's scroll list. It is a gutter wider than its cards on both sides. */
function PlaneList({
  column,
  title,
  span: [left, right],
  rows,
  listKey,
  onScroll,
  children,
  ref,
}: {
  column: Column;
  title: string;
  span: Span;
  rows: number;
  listKey: string;
  onScroll: OnScroll;
  children: ReactNode;
  ref?: Ref<HTMLDivElement>;
}) {
  const height = contentHeight(rows);
  return (
    <div
      ref={ref}
      className={cn("obs-list", height > LIST_HEIGHT && "scrolls")}
      role="group"
      aria-label={title}
      style={{
        left: left - LIST_GUTTER,
        top: LIST_TOP,
        width: right - left + 2 * LIST_GUTTER,
        height: LIST_HEIGHT,
      }}
      onScroll={(event) => onScroll(column, listKey, event.currentTarget.scrollTop)}
    >
      <div className="relative" style={{ height }}>
        {children}
      </div>
    </div>
  );
}

type NodeListProps = {
  role: Role;
  title: string;
  span: Span;
  listKey: string;
  graph: Graph;
  flow: AgentFlow | null;
  picked: string | undefined;
  highlight: Highlight;
  onScroll: OnScroll;
  onPick: (role: Role, id: string) => void;
  lists: RefObject<Map<Role, HTMLElement>>;
  clicked: RefObject<Role | null>;
};

/** The cards of the users, agents, peers or apps. Scrolling only redraws the lines, not these. */
const NodeList = memo(function NodeList({
  role,
  title,
  span,
  listKey,
  graph,
  flow,
  picked,
  highlight,
  onScroll,
  onPick,
  lists,
  clicked,
}: NodeListProps) {
  const nodes = nodesIn(graph, role, flow);
  return (
    <PlaneList
      ref={(element) => {
        if (element) lists.current.set(role, element);
        return () => void lists.current.delete(role);
      }}
      column={role}
      title={title}
      span={span}
      rows={nodes.length}
      listKey={listKey}
      onScroll={onScroll}
    >
      {nodes.map((node, index) => {
        const subtitle = subtitleOf(node, role, flow);
        const isPicked = picked === node.id;
        return (
          <button
            key={node.id}
            type="button"
            className={cn(
              "obc",
              !highlight.isLit(role, node.id) && "off",
              (isPicked || highlight.matches.has(node.id)) && "sel",
            )}
            style={rowStyle(index, span)}
            aria-pressed={isPicked}
            onClick={() => {
              clicked.current = role;
              onPick(role, node.id);
            }}
          >
            <NodeFace node={node} />
            <span className="tx">
              <b title={node.name}>{node.name}</b>
              {subtitle ? <em>{subtitle}</em> : null}
            </span>
          </button>
        );
      })}
    </PlaneList>
  );
});
