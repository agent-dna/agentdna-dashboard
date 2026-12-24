"use client";

import Link from "next/link";
import { type KeyboardEvent as ReactKeyboardEvent, useEffect, useMemo, useState } from "react";

import { useOverlayLayer } from "@/components/overlays/overlay-context";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Segmented } from "@/components/ui/segmented";
import type { AgentFlow, FlowQuery, Observability, RunsQuery } from "@/lib/api/observability";
import { formatCount } from "@/lib/format";
import { rangeLabels } from "@/lib/ranges";
import { rangeHref, type RangeKey } from "@/lib/routes";

import { loadFlow, loadRuns } from "../actions";
import {
  createGraph,
  emptySelection,
  type Graph,
  hasPicks,
  pickNode,
  type Picks,
  type Role,
  rolesFrom,
  searchNodes,
  type Selection,
} from "../_lib/graph";
import { observabilityHref } from "../_lib/url";
import { ObservabilityRange } from "./observability-range";
import { PlaneInfo } from "./plane-info";
import { PlaneMap } from "./plane-map";
import { useLoaded } from "./use-loaded";

function firstSelection(graph: Graph, agent: string | undefined) {
  const empty = emptySelection("user");
  return agent && graph.node(agent) ? pickNode(graph, empty, "agent", agent) : empty;
}

function flowQueryOf(range: RangeKey, { user, agent, peer, app }: Picks): FlowQuery | null {
  if (!agent) return null;
  if (user) return { range, agentId: agent, peerId: peer, userId: user };
  return app ? { range, agentId: agent, peerId: peer, appId: app } : null;
}

const runsQueryOf = (range: RangeKey, { user, agent, peer, app }: Picks): RunsQuery | null =>
  user && agent ? { range, userId: user, agentId: agent, peerId: peer, appId: app } : null;

export function ObservabilityView({
  data,
  range,
  now,
  agent,
}: {
  data: Observability;
  range: RangeKey;
  now: number;
  /** DID of the agent to start with. */
  agent?: string;
}) {
  const graph = useMemo(() => createGraph(data), [data]);
  const [selection, setSelection] = useState(() => firstSelection(graph, agent));
  const [isMenuFolded, setIsMenuFolded] = useState(false);
  const { totals } = graph;
  const { picks } = selection;

  const flow = useLoaded(flowQueryOf(range, picks), loadFlow);
  const runs = useLoaded(runsQueryOf(range, picks), loadRuns);

  // Another peer or app loads the flow again, with the same peers: they stay while it does.
  const flowKey = JSON.stringify([selection.start, picks[selection.start], picks.agent]);
  const [kept, setKept] = useState<{ key: string; flow: AgentFlow } | null>(null);
  if (flow.data && kept?.flow !== flow.data) setKept({ key: flowKey, flow: flow.data });
  const isKept = flow.state === "loading" && kept?.key === flowKey;
  const loaded = useMemo(
    () => ({
      flow: flow.data ?? (isKept && kept ? { ...kept.flow, users: null } : null),
      runs: runs.data?.runs ?? null,
    }),
    [flow.data, isKept, kept, runs.data],
  );

  /** Every change goes through here, so the URL always names the picked agent. */
  const select = (next: Selection) => {
    setSelection(next);
    if (next.picks.agent !== picks.agent)
      window.history.replaceState(null, "", observabilityHref(range, next.picks.agent));
  };

  const isEmpty = !hasPicks(selection) && !selection.search && selection.risk === "all";
  const clear = () => select(emptySelection(selection.start));

  const pick = (role: Role, id: string) =>
    select(pickNode(graph, selection, role, id, loaded.flow));
  const pickFirstMatch = (event: ReactKeyboardEvent) => {
    const found = searchNodes(graph, selection.search) ?? [];
    // An app often shares its name with the agents that use it: the app comes first.
    const first = found.find((node) => node.kind !== "agent") ?? found[0];
    if (event.key !== "Enter" || !first) return;
    event.preventDefault();
    const role = rolesFrom[selection.start].find((item) => item === first.kind);
    if (role) select(pickNode(graph, emptySelection(selection.start), role, first.id));
  };

  // Escape goes back one step: first the open intent, then everything. Panels and menus close first.
  useOverlayLayer(
    "sheet",
    () => (selection.runId === null ? clear() : select({ ...selection, runId: null })),
    !isEmpty,
  );

  // The design's CSS folds the app's menu by a class on <body>.
  useEffect(() => {
    document.body.classList.toggle("obs-rail", isMenuFolded);
    return () => document.body.classList.remove("obs-rail");
  }, [isMenuFolded]);

  return (
    <>
      <header className="header">
        <Button
          variant="ghost"
          className="icon"
          aria-label="Show or hide the menu"
          title="Menu: Show or hide it"
          aria-pressed={isMenuFolded}
          onClick={() => setIsMenuFolded(!isMenuFolded)}
        >
          <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="4" width="18" height="16" rx="3" />
            <path d="M9 4v16" />
          </svg>
        </Button>
        <h1>Observability</h1>
        <div className="right">
          <ObservabilityRange value={range} agent={picks.agent} />
        </div>
      </header>
      <div className="obs">
        <section className="obs-p" aria-label="Interaction plane">
          <div className="obs-top">
            <div>
              <h2>Interaction plane</h2>
              <p>
                {formatCount(totals.users, "identity", "identities")} ·{" "}
                {formatCount(totals.agents, "agent")} · {formatCount(totals.apps, "app")} ·{" "}
                {formatCount(totals.calls, "app call")} {rangeLabels[range].current}
              </p>
            </div>
            <div className="obs-tools">
              <div className="seg obs-from" role="group" aria-label="Start from">
                <span>Start from</span>
                {(["user", "app"] as const).map((start) => (
                  <button
                    key={start}
                    type="button"
                    aria-pressed={selection.start === start}
                    onClick={() => {
                      if (selection.start !== start) select(emptySelection(start));
                    }}
                  >
                    {start === "user" ? "User" : "App"}
                  </button>
                ))}
              </div>
              <label className="obs-find">
                <Icon name="search" />
                <input
                  type="text"
                  placeholder="Find a node…"
                  aria-label="Find a user, agent or app"
                  autoComplete="off"
                  spellCheck={false}
                  value={selection.search}
                  onChange={(event) =>
                    select({
                      ...selection,
                      search: event.target.value,
                      runId: null,
                    })
                  }
                  onKeyDown={pickFirstMatch}
                />
              </label>
              <Segmented
                label="Show"
                options={[
                  { value: "all", label: "All calls" },
                  { value: "risk", label: "High risk" },
                  { value: "flagged", label: "Flagged only" },
                ]}
                value={selection.risk}
                onChange={(risk) => select({ ...emptySelection(selection.start), risk })}
              />
            </div>
          </div>
          <PlaneMap
            key={selection.start}
            graph={graph}
            selection={selection}
            loaded={loaded}
            flow={flow}
            runs={runs}
            now={now}
            onPick={pick}
            onRun={(id) => {
              const isOpen = selection.runId === id;
              select({
                ...selection,
                runId: isOpen ? null : id,
                tab: isOpen ? null : "intent",
              });
            }}
          />
        </section>
        <PlaneInfo
          graph={graph}
          selection={selection}
          loaded={loaded}
          range={range}
          now={now}
          note={
            agent && !graph.node(agent)
              ? `The agent you opened did nothing ${rangeLabels[range].current}.`
              : undefined
          }
          onTab={(tab) => select({ ...selection, tab })}
          onClear={clear}
        />
        {totals.incidents === null ? null : (
          <p className="obs-f">
            <span>
              <Link href={rangeHref("/incidents", range)}>
                <b>{formatCount(totals.incidents, "incident")}</b>
              </Link>{" "}
              {rangeLabels[range].current}, on any call
            </span>
          </p>
        )}
      </div>
    </>
  );
}
