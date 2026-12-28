"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Badge, CodeBadge, MoreBadge } from "@/components/ix/badge";
import { DataGrid, type GridColumn } from "@/components/ix/grid/data-grid";
import { optionsOf, type PropMap, type SortMap } from "@/components/ix/grid/model";
import { Tabs } from "@/components/ix/tabs";
import { ProfileFact, ProfileHeader } from "@/components/report/profile-header";
import { SplitFact } from "@/components/report/split-fact";
import { CopyButton } from "@/components/ui/copy-button";
import { Icon } from "@/components/ui/icon";
import type { ToolDetail, ToolIntent } from "@/lib/api/tools";
import { formatCount, formatMinutesAgo, formatNumber } from "@/lib/format";
import { rangeLabels } from "@/lib/ranges";
import { agentHref, type RangeKey } from "@/lib/routes";
import { useOpenIntent } from "@/lib/use-open-intent";
import { useLater } from "@/lib/use-later";

import {
  checkShares,
  type SplitKey,
  splitKeys,
  splitLabels,
  type ToolAgent,
  toToolAgents,
} from "../_lib";
import { TrendCards } from "./trend-cards";

type TabKey = "all" | SplitKey | "agents";

const tabLabels: Record<TabKey, string> = {
  all: "All intents",
  grade: "GRADE incidents",
  cbac: "CBAC incidents",
  safe: "Safe listing incidents",
  other: "Other incidents",
  agents: "Agents",
};
const tabKeys = ["all", ...splitKeys, "agents"] as const;
const TAB_PANEL = "tool-intents";

const splitKeyOf = ({ check }: ToolIntent["incidents"][number]): SplitKey => check ?? "other";

export function ToolView({ detail, range }: { detail: ToolDetail; range: RangeKey }) {
  const { tool, trends, intents, lastUsedMinutesAgo } = detail;
  const agents = toToolAgents(tool.agents, useLater(detail.scores, []));
  const [tab, setTab] = useState<TabKey>("all");
  const shares = checkShares(tool.byCheck);
  const { current } = rangeLabels[range];
  const period = current.replace("in the ", "");

  const rowsOf = (key: TabKey) =>
    key === "all"
      ? intents
      : intents.filter(({ incidents }) => incidents.some((item) => splitKeyOf(item) === key));
  const countOf = (key: TabKey) => (key === "agents" ? agents.length : rowsOf(key).length);
  const [busiest] = tool.agents.toSorted((a, b) => b.calls - a.calls);

  return (
    <>
      <ProfileHeader
        tile={{ icon: "tool" }}
        name={tool.name}
        summary={
          busiest
            ? `Called ${formatCount(tool.calls, "time")} ${current}, the most by ${busiest.name}.`
            : `No agent called it ${current}.`
        }
        subtitle={
          <>
            <span className="mono fa-el">{tool.id}</span>
            <CopyButton value={tool.id} what="Service ID" />
          </>
        }
      >
        <ProfileFact
          icon="clock"
          label="Last used"
          value={lastUsedMinutesAgo === null ? "Never" : formatMinutesAgo(lastUsedMinutesAgo)}
        />
        <ProfileFact
          icon="agentsBot"
          label="Used by"
          value={formatCount(tool.agents.length, "agent")}
          detail={period}
        />
        <ProfileFact
          icon="swap"
          label="Intents"
          value={formatNumber(tool.intents)}
          detail={detail.isWholeOrganization ? period : `${period} · that you can see`}
        />
        <ProfileFact
          icon="ban"
          label="Incidents"
          value={formatNumber(tool.incidents)}
          detail={`in ${tool.incidentRate.toFixed(1)}% of intents`}
        />
        <SplitFact
          icon="gate"
          label="Incidents by check"
          none="None"
          parts={
            tool.incidents
              ? splitKeys.map((key, index) => ({
                  id: key,
                  label: splitLabels[key],
                  value: tool.byCheck[key],
                  share: shares[index] ?? "0%",
                  tip: `${splitLabels[key]}: ${formatCount(tool.byCheck[key], "incident")}`,
                }))
              : []
          }
        />
      </ProfileHeader>

      <div className="fr">
        <TrendCards
          trends={trends}
          totals={tool.byCheck}
          previousTotals={tool.previousByCheck}
          range={range}
        />
      </div>

      <section className="ix-card ag-tabs">
        <Tabs
          label="Service details"
          tabs={tabKeys
            .map((key) => ({ value: key, label: tabLabels[key], count: countOf(key) }))
            .filter(({ value, count }) => value !== "other" || count > 0)}
          value={tab}
          onValueChange={setTab}
          panelId={TAB_PANEL}
        />
        <div id={TAB_PANEL} role="tabpanel" aria-label={tabLabels[tab]}>
          {tab === "agents" ? (
            <AgentsTable agents={agents} range={range} />
          ) : (
            <IntentsTable key={tab} rows={rowsOf(tab)} />
          )}
        </div>
      </section>
    </>
  );
}

const openColumn = {
  id: "view",
  header: "",
  width: "40px",
  pinned: true,
  cellClassName: "c-view",
  cell: () => (
    <span className="ix-go">
      <Icon family="ix-i" name="chevR" />
    </span>
  ),
};

// ---- The intents that used the tool ----

const columns: GridColumn<ToolIntent>[] = [
  {
    id: "prompt",
    header: "Prompt",
    width: "minmax(280px, 1fr)",
    tip: "What was asked, and who started it.",
    locked: true,
    cellClassName: "fa-2",
    cell: ({ prompt, startedBy }) => (
      <>
        <b title={prompt}>{prompt}</b>
        <em>{startedBy}</em>
      </>
    ),
  },
  {
    id: "result",
    header: "Result",
    width: "112px",
    tip: "Whether something went wrong at this service.",
    cell: ({ incidents }) => (
      <Badge tone={incidents.length ? "blocked" : "successful"}>
        {incidents.length ? "Incident" : "Successful"}
      </Badge>
    ),
  },
  {
    id: "code",
    header: "Incident",
    width: "248px",
    tip: "The incident code and what it means.",
    cellClassName: "c-code",
    cell: ({ incidents: [first, ...rest] }) =>
      first ? (
        <>
          <CodeBadge
            severity={first.error.level}
            title={`${first.error.code}: ${first.error.name}`}
          >
            {first.error.code}
          </CodeBadge>
          <span className="lb">{first.error.name}</span>
          {rest.length ? (
            <MoreBadge
              count={rest.length}
              title={rest.map(({ error }) => `${error.code}: ${error.name}`).join(", ")}
            />
          ) : null}
        </>
      ) : (
        <span className="ix-nil">—</span>
      ),
  },
  {
    id: "check",
    header: "Check",
    width: "120px",
    tip: "The check that found the first incident.",
    cell: ({ incidents: [first] }) =>
      first ? splitLabels[splitKeyOf(first)] : <span className="ix-nil">—</span>,
  },
  {
    id: "inter",
    header: "Interactions",
    width: "112px",
    tip: "All interactions of the intent.",
    sort: "inter",
    cellClassName: "fa-n",
    cell: ({ interactions }) => formatNumber(interactions),
  },
  {
    id: "time",
    header: "When",
    width: "104px",
    sort: "time",
    cell: ({ minutesAgo }) => formatMinutesAgo(minutesAgo),
  },
  openColumn,
];

const sorts: SortMap<ToolIntent> = {
  time: {
    label: "When",
    icon: "clock",
    directions: ["Newest first", "Oldest first"],
    key: (intent) => intent.minutesAgo,
    descending: true,
  },
  inter: {
    label: "Interactions",
    icon: "hash",
    directions: ["Most first", "Fewest first"],
    key: (intent) => -intent.interactions,
    descending: true,
  },
};

function propsFor(rows: readonly ToolIntent[]): PropMap<ToolIntent> {
  const codes = new Map(
    rows.flatMap(({ incidents }) =>
      incidents.map(({ error }) => [String(error.code), error] as const),
    ),
  );
  return {
    check: {
      type: "select",
      label: "Check",
      icon: "shield",
      get: ({ incidents }) => (incidents.length ? incidents.map(splitKeyOf) : ["ok"]),
      options: [...splitKeys.map((key) => [key, splitLabels[key]] as const), ["ok", "No incident"]],
    },
    code: {
      type: "select",
      label: "Incident code",
      icon: "alert",
      get: ({ incidents }) => incidents.map(({ error }) => String(error.code)),
      options: [...codes]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([code, { name }]) => [code, name]),
      tag: (code, label) => (
        <>
          <CodeBadge severity={codes.get(code)?.level ?? "l"}>{code}</CodeBadge>
          <span className="nm">{label}</span>
        </>
      ),
    },
    by: {
      type: "select",
      label: "Started by",
      icon: "user",
      get: ({ startedBy }) => [startedBy],
      options: optionsOf(rows.map(({ startedBy }) => startedBy)),
    },
  };
}

function IntentsTable({ rows }: { rows: ToolIntent[] }) {
  const openIntent = useOpenIntent();
  return (
    <DataGrid
      inner
      storageKey="adna.tool.intentlist"
      noun={["intent", "intents"]}
      rows={rows}
      pageSize={10}
      getRowId={(intent) => intent.id}
      columns={columns}
      props={propsFor(rows)}
      sorts={sorts}
      defaultSort={{ key: "time", direction: 1 }}
      searchText={({ id, prompt, startedBy, incidents }) =>
        [id, prompt, startedBy, ...incidents.map(({ error }) => error.code)].join(" ")
      }
      searchLabel="Search intents"
      onRowOpen={(intent) => openIntent(intent.id)}
      emptyText="No intents in this range"
    />
  );
}

// ---- The agents that call the tool ----

const score = (value: number | undefined) =>
  value === undefined ? <span className="ix-nil">—</span> : Number(value.toFixed(2));

const agentColumns: GridColumn<ToolAgent>[] = [
  {
    id: "name",
    header: "Agent",
    width: "minmax(240px, 1fr)",
    sort: "name",
    cellClassName: "fa-who",
    cell: ({ name }) => (
      <>
        <Icon name="agentsBot" />
        <span className="ct">
          <b>
            <span className="t">{name}</span>
          </b>
        </span>
      </>
    ),
  },
  {
    id: "calls",
    header: "Calls",
    width: "96px",
    tip: "Calls to this service in this period.",
    sort: "calls",
    cellClassName: "fa-n",
    cell: ({ calls }) => formatNumber(calls),
  },
  {
    id: "trust",
    header: "Trust",
    width: "96px",
    tip: "CBAC trust score for this agent and service.",
    sort: "trust",
    cellClassName: "fa-n",
    cell: ({ scores }) => score(scores?.trust),
  },
  {
    id: "intent",
    header: "Intent score",
    width: "112px",
    cellClassName: "fa-n",
    cell: ({ scores }) => score(scores?.intent),
  },
  {
    id: "policy",
    header: "Policy score",
    width: "112px",
    cellClassName: "fa-n",
    cell: ({ scores }) => score(scores?.policy),
  },
  {
    id: "hall",
    header: "Hallucination",
    width: "120px",
    cellClassName: "fa-n",
    cell: ({ scores }) => score(scores?.hallucination),
  },
  openColumn,
];

const agentSorts: SortMap<ToolAgent> = {
  calls: {
    label: "Calls",
    icon: "hash",
    directions: ["Most first", "Fewest first"],
    key: (agent) => -agent.calls,
    descending: true,
  },
  trust: {
    label: "Trust",
    icon: "shield",
    directions: ["Lowest first", "Highest first"],
    key: ({ scores }) => scores?.trust ?? null,
  },
  name: {
    label: "Agent",
    icon: "bot",
    directions: ["A → Z", "Z → A"],
    key: (agent) => agent.name.toLowerCase(),
  },
};

function AgentsTable({ agents, range }: { agents: ToolAgent[]; range: RangeKey }) {
  const router = useRouter();
  return (
    <DataGrid
      inner
      bare
      storageKey="adna.tool.agents"
      noun={["agent", "agents"]}
      rows={agents}
      pageSize={Math.max(1, agents.length)}
      getRowId={(agent) => agent.id}
      columns={agentColumns}
      sorts={agentSorts}
      defaultSort={{ key: "calls", direction: 1 }}
      searchText={(agent) => agent.name}
      searchLabel="Search agents"
      onRowOpen={(agent) => router.push(agentHref(agent.id, { range }))}
      emptyText="No agent has called this service"
    />
  );
}
