"use client";

import { useRouter } from "next/navigation";
import { useMemo } from "react";

import { CodeBadge } from "@/components/ix/badge";
import { DataGrid, type GridColumn } from "@/components/ix/grid/data-grid";
import { type GridSort, optionsOf, type PropMap, type SortMap } from "@/components/ix/grid/model";
import {
  CheckSwatch,
  Report,
  ReportCard,
  ReportFact,
  Trend,
} from "@/components/report/report-card";
import { shortNumber } from "@/components/report/trend-scale";
import { AppLogo, shortAppName } from "@/components/ui/app-logo";
import { Icon } from "@/components/ui/icon";
import { checks } from "@/config/checks";
import type { Tool, ToolList } from "@/lib/api/tools";
import { formatNumber, shortenId } from "@/lib/format";
import { rangeLabels } from "@/lib/ranges";
import { type RangeKey, toolHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { checkShares, checkTips, splitKeys, splitLabels, totalOf } from "../_lib";
import { TrendCards } from "./trend-cards";

const mostFirst = (
  label: string,
  value: (tool: Tool) => number,
  change: Partial<GridSort<Tool>> = {},
): GridSort<Tool> => ({
  label,
  icon: "hash",
  directions: ["Most first", "Fewest first"],
  key: (tool) => -value(tool),
  descending: true,
  ...change,
});

const sorts: SortMap<Tool> = {
  inc: mostFirst("Incidents", (tool) => tool.incidents),
  rate: mostFirst("Incident rate", (tool) => tool.incidentRate, {
    icon: "percent",
    directions: ["Highest first", "Lowest first"],
  }),
  grade: mostFirst("GRADE incidents", (tool) => tool.byCheck.grade),
  cbac: mostFirst("CBAC incidents", (tool) => tool.byCheck.cbac),
  safe: mostFirst("Safe listing incidents", (tool) => tool.byCheck.safe),
  other: mostFirst("Other incidents", (tool) => tool.byCheck.other),
  calls: mostFirst("Calls", (tool) => tool.calls),
  intents: mostFirst("Intents", (tool) => tool.intents),
  agents: mostFirst("Agents", (tool) => tool.agents.length, { icon: "bot" }),
  name: {
    label: "Service name",
    icon: "app",
    directions: ["A → Z", "Z → A"],
    key: (tool) => tool.name.toLowerCase(),
  },
};

const errorColumns = splitKeys.map((key, index): GridColumn<Tool> => ({
  id: key,
  header: splitLabels[key],
  width: "136px",
  tip:
    key === "other"
      ? "Incidents of the service itself, not from a check."
      : `${checks[key].description}: ${checkTips[key]}`,
  sort: key,
  hidden: key === "other",
  cellClassName: "fa-2",
  cell: ({ byCheck }) =>
    byCheck[key] ? (
      <>
        <b>{formatNumber(byCheck[key])}</b>
        <em>{checkShares(byCheck)[index]} of incidents</em>
      </>
    ) : (
      <b className="none">None</b>
    ),
}));

/** `averageRate` marks the tools with more than twice the average in red. */
const columnsFor = (averageRate: number): GridColumn<Tool>[] => [
  {
    id: "tool",
    header: "Service",
    width: "minmax(200px, 1fr)",
    sort: "name",
    locked: true,
    cellClassName: "fa-who",
    cell: ({ id, name }) => (
      <>
        <AppLogo name={shortAppName(name)} size={20} />
        <span className="ct">
          <b>
            <span className="t">{name}</span>
          </b>
          <em className="mono" title={id}>
            {shortenId(id)}
          </em>
        </span>
      </>
    ),
  },
  {
    id: "agents",
    header: "Agents",
    width: "84px",
    tip: "Agents that called this service in this period.",
    sort: "agents",
    cellClassName: "fa-n",
    cell: ({ agents }) => formatNumber(agents.length),
  },
  {
    id: "calls",
    header: "Calls",
    width: "84px",
    tip: "Calls from agents in this period.",
    sort: "calls",
    cellClassName: "fa-n",
    cell: ({ calls }) => formatNumber(calls),
  },
  {
    id: "intents",
    header: "Intents",
    width: "92px",
    tip: "Intents that used this service in this period.",
    sort: "intents",
    cellClassName: "fa-n",
    cell: ({ intents }) => formatNumber(intents),
  },
  {
    id: "inc",
    header: "Incidents",
    width: "132px",
    tip: "Calls to or from this service that went wrong, and the share of intents that had one. Red = more than twice the average rate.",
    sort: "inc",
    cellClassName: "fa-2",
    cell: (tool) =>
      tool.incidents ? (
        <>
          <b className={cn(tool.incidentRate > averageRate * 2 && "red")}>
            {formatNumber(tool.incidents)}
          </b>
          <em>{tool.incidentRate.toFixed(1)}% of intents</em>
        </>
      ) : (
        <b className="none">None</b>
      ),
  },
  ...errorColumns,
  {
    id: "top",
    header: "Most common incident",
    width: "196px",
    tip: "The incident code this service returned most often.",
    hidden: true,
    cellClassName: "c-code",
    cell: ({ topError }) =>
      topError ? (
        <>
          <CodeBadge
            severity={topError.level}
            title={`${topError.code}: ${topError.name} · ${formatNumber(topError.count)} times`}
          >
            {topError.code}
          </CodeBadge>
          <span className="lb">{topError.name}</span>
        </>
      ) : (
        <span className="ix-nil">—</span>
      ),
  },
  {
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
  },
];

export function ToolsView({ list, range }: { list: ToolList; range: RangeKey }) {
  const router = useRouter();
  const { tools, trends, byCheck, previousByCheck, intents, incidentRate } = list;
  const incidents = totalOf(byCheck);
  const shares = checkShares(byCheck);
  const { current, previous } = rangeLabels[range];
  const agents = new Set(tools.flatMap((tool) => tool.agents.map((agent) => agent.id)));

  const props = useMemo<PropMap<Tool>>(
    () => ({
      agents: {
        type: "select",
        label: "Agent",
        icon: "bot",
        get: (tool) => tool.agents.map((agent) => agent.name),
        options: optionsOf(tools.flatMap((tool) => tool.agents.map((agent) => agent.name))),
      },
      grade: {
        type: "number",
        label: "GRADE incidents",
        icon: "hash",
        get: (tool) => tool.byCheck.grade,
        placeholder: "e.g. 100",
      },
      cbac: {
        type: "number",
        label: "CBAC incidents",
        icon: "hash",
        get: (tool) => tool.byCheck.cbac,
        placeholder: "e.g. 100",
      },
      inc: {
        type: "number",
        label: "Incidents",
        icon: "hash",
        get: (tool) => tool.incidents,
        placeholder: "e.g. 100",
      },
      rate: {
        type: "number",
        label: "Incident rate",
        icon: "percent",
        get: (tool) => tool.incidentRate,
        placeholder: "Percent, e.g. 5",
      },
      intents: {
        type: "number",
        label: "Intents",
        icon: "hash",
        get: (tool) => tool.intents,
        placeholder: "e.g. 1000",
      },
      name: { type: "text", label: "Service name", icon: "app", get: (tool) => tool.name },
    }),
    [tools],
  );

  return (
    <>
      <Report label="Services report">
        <ReportCard label="Services" value={formatNumber(tools.length)} unit="registered">
          <ReportFact>
            <b>{formatNumber(tools.filter((tool) => tool.calls > 0).length)}</b>called {current}
          </ReportFact>
          <ReportFact>
            by <b>{formatNumber(agents.size)}</b>agents
          </ReportFact>
        </ReportCard>
        <ReportCard label="Intents that used a service" value={shortNumber(intents)} unit={current}>
          <ReportFact>
            <b>{(100 - incidentRate).toFixed(1)}%</b>had no incident
          </ReportFact>
          {list.isWholeOrganization ? null : <ReportFact>Only intents you can see</ReportFact>}
        </ReportCard>
        <ReportCard
          label="Incidents"
          value={formatNumber(incidents)}
          unit={`in ${incidentRate.toFixed(1)}% of intents`}
          trend={
            <Trend current={incidents} previous={totalOf(previousByCheck)} period={previous} />
          }
        >
          {splitKeys.map((key, index) =>
            key === "other" && !byCheck.other ? null : (
              <ReportFact key={key}>
                <CheckSwatch check={key === "other" ? null : key} />
                <b>{shares[index]}</b>
                {splitLabels[key]}
              </ReportFact>
            ),
          )}
        </ReportCard>
        <TrendCards
          trends={trends}
          totals={byCheck}
          previousTotals={previousByCheck}
          range={range}
        />
      </Report>
      <DataGrid
        storageKey="adna.tools.list"
        noun={["service", "services"]}
        title="All services"
        rows={tools}
        getRowId={(tool) => tool.id}
        columns={columnsFor(incidentRate)}
        props={props}
        sorts={sorts}
        defaultSort={{ key: "inc", direction: 1 }}
        searchText={(tool) =>
          [tool.name, tool.id, ...tool.agents.map((agent) => agent.name)].join(" ")
        }
        searchLabel="Search services or agents"
        onRowOpen={(tool) => router.push(toolHref(tool.id, range))}
      />
    </>
  );
}
