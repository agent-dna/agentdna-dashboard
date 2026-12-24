"use client";

import type { Route } from "next";
import { Fragment, type ReactNode } from "react";

import { Badge } from "@/components/ix/badge";
import { ButtonLink, IconButton } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icon";
import type { GraphNode, GraphRun } from "@/lib/api/observability";
import { formatCount, formatNumber, formatTimeAgo } from "@/lib/format";
import { rangeLabels } from "@/lib/ranges";
import { agentHref, intentHref, type RangeKey, toolHref, userHref } from "@/lib/routes";

import {
  type Graph,
  hasPicks,
  infoSubjects,
  type InfoTab,
  type Loaded,
  risksIn,
  searchNodes,
  type Selection,
  traceOf,
} from "../_lib/graph";
import { NodeFace } from "./node-face";

const tabs: readonly { value: InfoTab; label: string; icon: IconName }[] = [
  { value: "user", label: "User Info", icon: "user" },
  { value: "agent", label: "Agents Info", icon: "agentsBot" },
  { value: "app", label: "Application Info", icon: "app" },
  { value: "intent", label: "Intent Info", icon: "lines" },
];

const howTo = {
  user: "Start with a user: the agents they asked and the apps involved light up. Pick an agent to see their intents and the agents it worked with, then a peer or an app to narrow them down.",
  app: "Start with an app: the agents whose intents reached it light up. Pick an agent to see the agents it worked with, then a user to see their intents.",
};

type PlaneInfoProps = {
  graph: Graph;
  selection: Selection;
  loaded: Loaded;
  range: RangeKey;
  now: number;
  /** Shown while nothing is picked. */
  note?: string;
  onTab: (tab: InfoTab) => void;
  onClear: () => void;
};

/** Under the map: the picked path, and details of what is on it. */
export function PlaneInfo(props: PlaneInfoProps) {
  const { graph, selection, loaded, range, now, note, onTab, onClear } = props;
  const subjects = infoSubjects(graph, selection, loaded);
  const { user, agent, app, intent } = subjects;
  const wanted = selection.tab;
  // The wanted tab, or the last one that has something to show.
  const tab =
    wanted && subjects[wanted]
      ? wanted
      : (tabs.findLast(({ value }) => subjects[value])?.value ?? null);

  let body: ReactNode = <p className="obs-how">{note ?? howTo[selection.start]}</p>;
  if (tab === "user" && user) body = <UserInfo graph={graph} user={user} range={range} />;
  else if (tab === "agent" && agent)
    body = <AgentInfo graph={graph} agent={agent} loaded={loaded} range={range} now={now} />;
  else if (tab === "app" && app) body = <AppInfo graph={graph} app={app} range={range} />;
  else if (tab === "intent" && intent)
    body = <IntentInfo run={intent} startedBy={user?.name} now={now} />;

  return (
    <section className="obs-info" aria-label="Details">
      <div className="obs-tabs" role="tablist" aria-label="Details">
        {tabs.map(({ value, label, icon }) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            disabled={!subjects[value]}
            onClick={() => onTab(value)}
          >
            <Icon name={icon} />
            {label}
          </button>
        ))}
        {tab || selection.search || selection.risk !== "all" ? (
          <IconButton
            icon="x"
            label="Clear"
            title="Clear: Or press Esc"
            variant="ghost"
            onClick={onClear}
          />
        ) : null}
      </div>
      <div className="obs-ib">
        <p className="obs-trace">
          <i>Trace</i>
          <Trace {...props} />
        </p>
        {body}
      </div>
    </section>
  );
}

function Trace({ graph, selection, loaded, range }: PlaneInfoProps) {
  const { search, risk } = selection;
  const run = loaded.runs?.find(({ id }) => id === selection.runId);
  const found = searchNodes(graph, search);

  if (run) return <b>{run.prompt}</b>;
  if (hasPicks(selection))
    return traceOf(graph, selection, loaded).map(({ role, name, isOne }, index) => (
      <Fragment key={role}>
        {index ? <Icon name="arrow" /> : null}
        {isOne ? <b>{name}</b> : <span>{name}</span>}
      </Fragment>
    ));
  if (risk !== "all") {
    const calls = graph.links.reduce((sum, link) => sum + risksIn(link, risk), 0);
    const all = graph.links.reduce((sum, link) => sum + link.count, 0);
    return (
      <>
        <b>
          {calls ? formatCount(calls, "call") : "No call"}{" "}
          {risk === "risk" ? "with a high risk" : "flagged"}
        </b>
        <em>
          of {formatCount(all, "call")} to agents and apps {rangeLabels[range].current}
        </em>
      </>
    );
  }
  if (found)
    return (
      <>
        <b>
          {found.length
            ? formatCount(found.length, "match", "matches")
            : `Nothing is called “${search.trim()}”`}
        </b>
        <em>
          {found.length ? "Press Enter to pick the first one" : "Try a user, agent or app name"}
        </em>
      </>
    );
  return <b>No selection</b>;
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <b>{formatNumber(value)}</b>
      <span>{label}</span>
    </div>
  );
}

const plural = (count: number, one: string) => (count === 1 ? one : `${one}s`);

type Connection = { node: GraphNode; value: string };

/** The people, agents or apps a node exchanged calls with, most calls first. */
function connectionsOf(graph: Graph, id: string, kind: GraphNode["kind"]): Connection[] {
  return graph.links
    .filter((link) => link.from === id || link.to === id)
    .toSorted((a, b) => b.count - a.count)
    .flatMap((link) => {
      const node = graph.node(link.from === id ? link.to : link.from);
      return node?.kind === kind ? [{ node, value: formatCount(link.count, "call") }] : [];
    });
}

function Connections({ items }: { items: readonly Connection[] }) {
  return (
    <div className="obs-rows">
      {items.map(({ node, value }) => (
        <div key={node.id} className="obs-row">
          <NodeFace node={node} />
          <b title={node.name}>{node.name}</b>
          <span className="v">{value}</span>
        </div>
      ))}
    </div>
  );
}

function InfoHeader({ node, text, href }: { node: GraphNode; text: string; href: Route }) {
  const what = { user: "user", agent: "agent", app: "service" }[node.kind];
  return (
    <div className="obs-ih">
      <NodeFace node={node} />
      <div>
        <h3>{node.name}</h3>
        <p>{text}</p>
      </div>
      <ButtonLink href={href}>Open {what}</ButtonLink>
    </div>
  );
}

function UserInfo({ graph, user, range }: { graph: Graph; user: GraphNode; range: RangeKey }) {
  const agents = connectionsOf(graph, user.id, "agent");
  const apps = new Set(
    graph.paths.flatMap((path) => (path.userId === user.id && path.appId ? [path.appId] : [])),
  ).size;
  return (
    <>
      <InfoHeader
        node={user}
        text={`Asked these agents ${rangeLabels[range].current}`}
        href={userHref(user.pageId, range)}
      />
      <div className="obs-st">
        <Stat value={user.calls} label={`${plural(user.calls, "Call")} to agents`} />
        <Stat value={agents.length} label={plural(agents.length, "Agent")} />
        <Stat value={apps} label={plural(apps, "App")} />
        <Stat value={user.flagged} label="Flagged" />
      </div>
      <h4>Agents they asked</h4>
      <Connections items={agents} />
    </>
  );
}

function AgentInfo({
  graph,
  agent,
  loaded: { flow },
  range,
  now,
}: {
  graph: Graph;
  agent: GraphNode;
  loaded: Loaded;
  range: RangeKey;
  now: number;
}) {
  const { about } = agent;
  // The loaded peers belong to the picked agent. This can also be one of the peers.
  const isPeer = flow?.peers.some(({ id }) => id === agent.id);
  const peers = (isPeer ? [] : (flow?.peers ?? [])).flatMap((peer) => {
    const node = graph.node(peer.id);
    return node ? [{ node, value: formatCount(peer.intents, "shared intent") }] : [];
  });
  const groups = [
    { title: "Asked by", items: connectionsOf(graph, agent.id, "user") },
    { title: "Worked with, on this path", items: peers },
    { title: "Called", items: connectionsOf(graph, agent.id, "app") },
  ].filter(({ items }) => items.length);
  const facts = [
    `${formatCount(agent.calls, "app call")} ${rangeLabels[range].current}`,
    agent.flagged ? `${formatNumber(agent.flagged)} flagged` : null,
    about &&
      `deployed ${about.deployedBy ? `by ${about.deployedBy} ` : ""}${formatTimeAgo(about.createdAt, now)}`,
    about && (about.hasPolicy ? "has a policy" : "no policy"),
    about && `score ${about.score} all time`,
  ].filter(Boolean);

  return (
    <>
      <InfoHeader node={agent} text={facts.join(" · ")} href={agentHref(agent.pageId, { range })} />
      {groups.length ? (
        <div className="obs-cols">
          {groups.map(({ title, items }) => (
            <div key={title}>
              <h4>{title}</h4>
              <Connections items={items} />
            </div>
          ))}
        </div>
      ) : (
        <p className="obs-how">It only exchanged calls with other agents.</p>
      )}
    </>
  );
}

function AppInfo({ graph, app, range }: { graph: Graph; app: GraphNode; range: RangeKey }) {
  const agents = connectionsOf(graph, app.id, "agent");
  const users = new Set(
    graph.paths.filter((path) => path.appId === app.id).map((path) => path.userId),
  ).size;
  return (
    <>
      <InfoHeader
        node={app}
        text={`Called by these agents ${rangeLabels[range].current}`}
        href={toolHref(app.pageId, range)}
      />
      <div className="obs-st">
        <Stat value={app.calls} label={plural(app.calls, "Call")} />
        <Stat value={agents.length} label={plural(agents.length, "Agent")} />
        <Stat value={users} label={plural(users, "User")} />
        <Stat value={app.flagged} label="Flagged" />
      </div>
      <h4>Agents that called it</h4>
      <Connections items={agents} />
    </>
  );
}

const results = {
  allowed: { text: "No incidents", badge: "Allowed", tone: "successful" },
  elevated: { text: "High risk", badge: "High risk", tone: "warning" },
  flagged: { text: "Flagged", badge: "Flagged", tone: "blocked" },
} as const;

function IntentInfo({
  run,
  startedBy,
  now,
}: {
  run: GraphRun;
  startedBy: string | undefined;
  now: number;
}) {
  const { text, badge, tone } = results[run.outcome];
  const apps = new Set(run.calls.map(({ appId }) => appId)).size;
  const status = (
    <>
      <b>
        {run.policy ?? text} · {formatCount(run.interactions, "interaction")}
      </b>{" "}
      <Badge tone={tone}>{badge}</Badge>
    </>
  );
  return (
    <>
      {run.outcome === "allowed" ? (
        <div className="obs-okbar">
          <Icon name="policy" />
          {status}
        </div>
      ) : (
        <p className="obs-how">{status}</p>
      )}
      <h3 className="obs-q">{run.prompt}</h3>
      <p className="obs-how">
        Started by <b>{startedBy}</b> {formatTimeAgo(run.startedAt, now)}.{" "}
        {run.reviewStatus === "Acknowledged" ? "Reviewed." : "Not reviewed."}
      </p>
      <div className="obs-st">
        <Stat value={run.agentIds.length} label={plural(run.agentIds.length, "Agent")} />
        <Stat value={apps} label={plural(apps, "App")} />
        <Stat value={run.interactions} label={plural(run.interactions, "Interaction")} />
        <Stat value={run.flags} label="Flagged" />
      </div>
      <p className="obs-how">
        <ButtonLink href={intentHref(run.id)}>See every step</ButtonLink>
      </p>
    </>
  );
}
