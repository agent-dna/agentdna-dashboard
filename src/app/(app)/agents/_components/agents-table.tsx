"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { PolicyPanel } from "@/components/agents/policy-panel";
import { DataGrid, type GridColumn } from "@/components/ix/grid/data-grid";
import { MoreBadge } from "@/components/ix/badge";
import type { GridGroup, PropMap, SortMap } from "@/components/ix/grid/model";
import { RiskSquare } from "@/components/report/report-card";
import { AppLogo } from "@/components/ui/app-logo";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { riskKeys, riskRank, risks } from "@/config/checks";
import type { Agent } from "@/lib/api/agents";
import { formatNumber, shortenId } from "@/lib/format";
import { agentHref, type RangeKey } from "@/lib/routes";

const NONE = "none";

const optionsOf = (values: readonly string[]) =>
  [...new Set(values)].sort((a, b) => a.localeCompare(b)).map((value) => [value, value] as const);

/** The most severe incident the agent caused. */
const worstOf = (agent: Agent) => riskKeys.find((risk) => agent.bySeverity[risk] > 0);

/** The "All agents" table, with the policy panel its Policy column opens. */
export function AgentsTable({
  agents,
  range,
  canManage,
  onlyWithIncidents = false,
}: {
  agents: readonly Agent[];
  range: RangeKey;
  canManage: boolean;
  /** Starts with a filter on agents that had an incident. */
  onlyWithIncidents?: boolean;
}) {
  const router = useRouter();
  const [policyId, setPolicyId] = useState<string | null>(null);
  // Looked up again, so the panel shows a policy that was just uploaded.
  const policyOf = agents.find(({ id }) => id === policyId);
  const columns = useMemo(() => columnsOf(canManage, setPolicyId), [canManage]);
  const props = useMemo(() => propsOf(agents), [agents]);

  return (
    <>
      <DataGrid
        storageKey="adna.agents.view.2"
        noun={["agent", "agents"]}
        title="All agents"
        rows={agents}
        getRowId={(agent) => agent.id}
        columns={columns}
        props={props}
        sorts={sorts}
        groups={groups}
        defaultSort={{ key: "calls", direction: 1 }}
        initialFilters={onlyWithIncidents ? { worst: riskKeys } : undefined}
        searchText={({ id, name, owner, apps }) =>
          [id, name, owner ?? "", ...apps.map((app) => app.name)].join(" ")
        }
        searchLabel="Search agents, apps, owners"
        onRowOpen={(agent) => router.push(agentHref(agent.id, { range }))}
      />
      {policyOf ? (
        <PolicyPanel agent={policyOf} canUpload={canManage} onClose={() => setPolicyId(null)} />
      ) : null}
    </>
  );
}

function columnsOf(canManage: boolean, onPolicy: (id: string) => void): GridColumn<Agent>[] {
  return [
    {
      id: "agent",
      header: "Agent",
      width: "minmax(200px, 1fr)",
      sort: "name",
      locked: true,
      cellClassName: "fa-who",
      cell: ({ id, name, isRevoked }) => (
        <>
          <Icon name="agentsBot" />
          <span className="ct">
            <b>
              <span className="t">{name}</span>
              {isRevoked ? <span className="tag">Revoked</span> : null}
            </b>
            <em title={id}>{shortenId(id)}</em>
          </span>
        </>
      ),
    },
    {
      id: "owner",
      header: "Owner",
      width: "148px",
      tip: "The person who deployed this agent.",
      sort: "owner",
      cell: ({ owner }) =>
        owner ? (
          <span className="fa-el" title={owner}>
            {owner}
          </span>
        ) : (
          <span className="ix-nil">—</span>
        ),
    },
    {
      id: "apps",
      header: "Apps called",
      width: "136px",
      tip: "The apps it called in this period, most used first.",
      cellClassName: "c-apps",
      cell: ({ apps }) =>
        apps.length ? (
          <>
            {apps.slice(0, 3).map(({ id, name, calls }) => (
              <span
                key={id}
                className="ix-ap"
                role="img"
                aria-label={name}
                title={`${name}: ${formatNumber(calls)} calls`}
              >
                <AppLogo name={name} size={16} />
              </span>
            ))}
            {apps.length > 3 ? (
              <MoreBadge
                count={apps.length - 3}
                title={apps
                  .slice(3)
                  .map(({ name }) => name)
                  .join(", ")}
              />
            ) : null}
          </>
        ) : (
          <span className="ix-nil">—</span>
        ),
    },
    {
      id: "calls",
      header: "App calls",
      width: "112px",
      tip: "How many calls to apps it made in this period.",
      sort: "calls",
      cellClassName: "fa-n",
      cell: ({ calls }) => formatNumber(calls),
    },
    {
      id: "inc",
      header: "Incidents",
      width: "112px",
      tip: "Incidents it caused in this period.",
      sort: "inc",
      cellClassName: "fa-n",
      cell: ({ incidents, bySeverity }) =>
        incidents ? (
          <span
            title={riskKeys
              .filter((risk) => bySeverity[risk] > 0)
              .map((risk) => `${formatNumber(bySeverity[risk])} ${risks[risk].toLowerCase()}`)
              .join(" · ")}
          >
            {formatNumber(incidents)}
          </span>
        ) : (
          <span className="faint">None</span>
        ),
    },
    {
      id: "worst",
      header: "Worst incident",
      width: "132px",
      tip: "The most severe incident it caused in this period.",
      sort: "worst",
      cell: (agent) => {
        const worst = worstOf(agent);
        if (!worst) return <span className="ix-nil">—</span>;
        return (
          <>
            <RiskSquare risk={worst} />
            {risks[worst]}
          </>
        );
      },
    },
    {
      id: "score",
      header: "Score",
      width: "92px",
      tip: "Share of its interactions without an incident, since it was created.",
      sort: "score",
      cellClassName: "fa-n",
      cell: ({ score, totalInteractions }) =>
        totalInteractions ? (
          `${Number(score.toFixed(1))}%`
        ) : (
          <span className="ix-nil" title="No interactions yet">
            —
          </span>
        ),
    },
    {
      id: "pol",
      header: "Policy",
      width: "116px",
      cell: ({ id, name, policy }) =>
        policy || canManage ? (
          <Button
            icon={policy ? "policy" : "upload"}
            aria-label={`${policy ? "View" : "Upload"} policy of ${name}`}
            onClick={() => onPolicy(id)}
          >
            {policy ? "View" : "Upload"}
          </Button>
        ) : (
          <span className="faint">None</span>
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
}

const propsOf = (agents: readonly Agent[]): PropMap<Agent> => ({
  worst: {
    type: "select",
    label: "Worst incident",
    icon: "shield",
    get: (agent) => [worstOf(agent) ?? NONE],
    options: [...riskKeys.map((risk) => [risk, risks[risk]] as const), [NONE, "No incident"]],
    tag: (value, label) => (
      <>
        <i className={`fs-sq ${value === NONE ? "N" : value}`} />
        <span className="nm">{label}</span>
      </>
    ),
  },
  owner: {
    type: "select",
    label: "Owner",
    icon: "user",
    get: ({ owner }) => [owner ?? NONE],
    options: [...optionsOf(agents.flatMap(({ owner }) => owner ?? [])), [NONE, "Not recorded"]],
  },
  apps: {
    type: "select",
    label: "Apps called",
    icon: "app",
    get: ({ apps }) => apps.map(({ name }) => name),
    options: optionsOf(agents.flatMap(({ apps }) => apps.map(({ name }) => name))),
    tag: (value, label) => (
      <>
        <AppLogo name={value} size={16} />
        <span className="nm">{label}</span>
      </>
    ),
  },
  ran: {
    type: "select",
    label: "Activity",
    icon: "activity",
    get: ({ ran }) => [ran ? "yes" : "no"],
    options: [
      ["yes", "Ran in this period"],
      ["no", "Didn’t run"],
    ],
  },
  pol: {
    type: "select",
    label: "Policy",
    icon: "policy",
    get: ({ policy }) => [policy ? "yes" : NONE],
    options: [
      ["yes", "Has a policy"],
      [NONE, "No policy"],
    ],
  },
  calls: {
    type: "number",
    label: "App calls",
    icon: "hash",
    get: ({ calls }) => calls,
    placeholder: "e.g. 100",
  },
  inc: {
    type: "number",
    label: "Incidents",
    icon: "hash",
    get: ({ incidents }) => incidents,
    placeholder: "e.g. 1",
  },
  score: {
    type: "number",
    label: "Score",
    icon: "percent",
    get: ({ score }) => score,
    placeholder: "Percent, e.g. 95",
  },
  name: { type: "text", label: "Agent name", icon: "bot", get: ({ name }) => name },
});

const sorts: SortMap<Agent> = {
  calls: {
    label: "App calls",
    icon: "hash",
    directions: ["Most first", "Fewest first"],
    key: ({ calls }) => -calls,
    descending: true,
  },
  inc: {
    label: "Incidents",
    icon: "hash",
    directions: ["Most first", "Fewest first"],
    key: ({ incidents }) => -incidents,
    descending: true,
  },
  worst: {
    label: "Worst incident",
    icon: "shield",
    directions: ["Most severe first", "Least severe first"],
    key: (agent) => {
      const worst = worstOf(agent);
      return worst ? riskRank(worst) : null;
    },
    descending: true,
  },
  score: {
    label: "Score",
    icon: "percent",
    directions: ["Lowest first", "Highest first"],
    key: ({ score, totalInteractions }) => (totalInteractions ? score : null),
  },
  owner: {
    label: "Owner",
    icon: "user",
    directions: ["A → Z", "Z → A"],
    key: ({ owner }) => owner?.toLowerCase() ?? null,
  },
  name: {
    label: "Agent name",
    icon: "bot",
    directions: ["A → Z", "Z → A"],
    key: ({ name }) => name.toLowerCase(),
  },
};

const groups: Record<string, GridGroup<Agent>> = {
  owner: {
    label: "Owner",
    of: ({ owner }) => ({ rank: owner ?? "~", label: owner ?? "Not recorded" }),
  },
  worst: {
    label: "Worst incident",
    of: (agent) => {
      const worst = worstOf(agent);
      return worst
        ? { rank: riskRank(worst), label: risks[worst] }
        : { rank: 9, label: "No incident" };
    },
  },
};
