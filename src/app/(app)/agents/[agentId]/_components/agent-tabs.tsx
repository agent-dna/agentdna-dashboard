"use client";

import { useRouter } from "next/navigation";
import { Activity, type ReactNode, type Ref, useId, useMemo } from "react";

import { shortHash } from "@/components/agents/agent-model";
import { Badge, MoreBadge } from "@/components/ix/badge";
import { DataGrid, type GridColumn } from "@/components/ix/grid/data-grid";
import type { PropMap, SortMap } from "@/components/ix/grid/model";
import { Tabs } from "@/components/ix/tabs";
import { useOverlays } from "@/components/overlays/overlay-context";
import { useSave } from "@/components/overlays/use-save";
import { RiskSquare } from "@/components/report/report-card";
import { AppLogo } from "@/components/ui/app-logo";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Icon } from "@/components/ui/icon";
import { riskKeys, riskRank, risks } from "@/config/checks";
import { setCredentialStatus } from "@/lib/api/actions";
import type {
  AgentCredential,
  AgentDetail,
  AgentIncident,
  AgentIntent,
  TrustScore,
} from "@/lib/api/agents";
import { formatCount, formatMinutesAgo, formatNumber } from "@/lib/format";
import { intentHref } from "@/lib/routes";
import { useLater } from "@/lib/use-later";

export type AgentTab = "intents" | "incidents" | "credentials" | "trust";

const noSearch = () => "";
const optionsOf = (values: readonly string[]) =>
  [...new Set(values)].sort((a, b) => a.localeCompare(b)).map((value) => [value, value] as const);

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

function AppsCell({ names }: { names: readonly string[] }) {
  const [only] = names;
  if (only === undefined) return <span className="ix-nil">—</span>;
  return (
    <>
      {names.slice(0, 3).map((name) => (
        <span key={name} className="ix-ap" title={name}>
          <AppLogo name={name} />
        </span>
      ))}
      {names.length === 1 ? (
        <span className="fa-el" title={only}>
          {only}
        </span>
      ) : null}
      {names.length > 3 ? (
        <MoreBadge count={names.length - 3} title={names.slice(3).join(", ")} />
      ) : null}
    </>
  );
}

function PersonCell({ name }: { name: string | null }) {
  if (name === null) return <span className="ix-nil">—</span>;
  return (
    <>
      <span className="av" aria-hidden="true">
        {name.charAt(0)}
      </span>
      <span className="fa-el">{name}</span>
    </>
  );
}

/** The tables at the bottom of an agent's page. */
export function AgentTabs({
  ref,
  detail,
  tab,
  target,
  onTab,
}: {
  ref: Ref<HTMLElement>;
  detail: AgentDetail;
  tab: AgentTab;
  /** Starts the incidents with a filter on what was called. A new `pick` restarts the table. */
  target: { value?: string; pick: number };
  onTab: (tab: AgentTab) => void;
}) {
  const panelId = useId();
  const { intents, incidents, credentials, canManage } = detail;
  const trust = useLater(detail.trust, []);

  const tabs: { value: AgentTab; label: string; count: number; table: ReactNode }[] = [
    {
      value: "intents",
      label: "Intents",
      count: intents.length,
      table: <IntentsTable rows={intents} />,
    },
    {
      value: "incidents",
      label: "Incidents",
      count: incidents.length,
      table: <IncidentsTable key={target.pick} rows={incidents} target={target.value} />,
    },
    {
      value: "credentials",
      label: "Credentials",
      count: credentials.length,
      table: <CredentialsTable rows={credentials} canManage={canManage} />,
    },
    ...(trust.length
      ? [
          {
            value: "trust" as const,
            label: "Trust scores",
            count: trust.length,
            table: <TrustTable rows={trust} />,
          },
        ]
      : []),
  ];

  return (
    <section ref={ref} className="ix-card ag-tabs">
      <Tabs
        label="Activity of this agent"
        tabs={tabs}
        value={tab}
        onValueChange={onTab}
        panelId={panelId}
      />
      <div id={panelId} role="tabpanel" aria-label={tabs.find(({ value }) => value === tab)?.label}>
        {/* Hidden tables keep their filters and sort. */}
        {tabs.map(({ value, table }) => (
          <Activity key={value} mode={value === tab ? "visible" : "hidden"}>
            {table}
          </Activity>
        ))}
      </div>
    </section>
  );
}

const intentColumns: GridColumn<AgentIntent>[] = [
  {
    id: "prompt",
    header: "Prompt",
    width: "minmax(220px, 1fr)",
    tip: "What the person asked.",
    locked: true,
    cellClassName: "fa-2",
    cell: ({ id, prompt }) => (
      <>
        <b title={prompt}>{prompt}</b>
        <em className="mono">{id}</em>
      </>
    ),
  },
  {
    id: "apps",
    header: "Apps",
    width: "168px",
    tip: "Every app the intent used, also through other agents.",
    cellClassName: "c-apps",
    cell: ({ apps }) => <AppsCell names={apps} />,
  },
  {
    id: "by",
    header: "Started by",
    width: "148px",
    sort: "by",
    cellClassName: "c-by",
    cell: ({ startedBy }) => <PersonCell name={startedBy} />,
  },
  {
    id: "res",
    header: "Result",
    width: "124px",
    tip: "Incidents anywhere in the intent, also those of other agents.",
    sort: "res",
    cell: ({ incidents }) => (
      <Badge tone={incidents ? "blocked" : "successful"}>
        {incidents ? formatCount(incidents, "incident") : "Successful"}
      </Badge>
    ),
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

const intentSorts: SortMap<AgentIntent> = {
  time: {
    label: "When",
    icon: "clock",
    directions: ["Newest first", "Oldest first"],
    key: (intent) => intent.minutesAgo,
    descending: true,
  },
  res: {
    label: "Result",
    icon: "alert",
    directions: ["Most incidents first", "Successful first"],
    key: (intent) => -intent.incidents,
  },
  by: {
    label: "Started by",
    icon: "user",
    directions: ["A → Z", "Z → A"],
    key: (intent) => intent.startedBy.toLowerCase(),
  },
};

function IntentsTable({ rows }: { rows: readonly AgentIntent[] }) {
  const router = useRouter();
  const props = useMemo<PropMap<AgentIntent>>(
    () => ({
      res: {
        type: "select",
        label: "Result",
        icon: "alert",
        get: ({ incidents }) => [incidents ? "incident" : "successful"],
        options: [
          ["successful", "Successful"],
          ["incident", "With incident"],
        ],
      },
      app: {
        type: "select",
        label: "App",
        icon: "app",
        get: ({ apps }) => apps,
        options: optionsOf(rows.flatMap(({ apps }) => apps)),
        tag: appTag,
      },
      by: {
        type: "select",
        label: "Started by",
        icon: "user",
        get: ({ startedBy }) => [startedBy],
        options: optionsOf(rows.map(({ startedBy }) => startedBy)),
      },
    }),
    [rows],
  );
  return (
    <DataGrid
      inner
      storageKey="adna.agent.intents.2"
      noun={["intent", "intents"]}
      rows={rows}
      getRowId={(intent) => intent.id}
      columns={intentColumns}
      props={props}
      sorts={intentSorts}
      defaultSort={{ key: "time", direction: 1 }}
      pageSize={10}
      searchText={({ id, prompt, apps, startedBy }) => [id, prompt, ...apps, startedBy].join(" ")}
      searchLabel="Search intents"
      onRowOpen={(intent) => router.push(intentHref(intent.id))}
      emptyText="No intents in this range"
    />
  );
}

const appTag = (value: string, label: string) => (
  <>
    <AppLogo name={value} />
    <span className="nm">{label}</span>
  </>
);

const incidentColumns: GridColumn<AgentIncident>[] = [
  {
    id: "what",
    header: "What happened",
    width: "minmax(220px, 1fr)",
    locked: true,
    cellClassName: "fa-2",
    cell: ({ title, intentId }) => (
      <>
        <b title={title}>{title}</b>
        <em className="mono">{intentId}</em>
      </>
    ),
  },
  {
    id: "to",
    header: "Called",
    width: "180px",
    tip: "The app or agent it called when this happened.",
    cellClassName: "c-apps",
    cell: ({ target }) => <AppsCell names={[target]} />,
  },
  {
    id: "by",
    header: "Started by",
    width: "148px",
    sort: "by",
    cellClassName: "c-by",
    cell: ({ startedBy }) => <PersonCell name={startedBy} />,
  },
  {
    id: "sev",
    header: "Severity",
    width: "108px",
    sort: "sev",
    cell: ({ severity }) => (
      <>
        <RiskSquare risk={severity} />
        {risks[severity]}
      </>
    ),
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

const incidentSorts: SortMap<AgentIncident> = {
  time: {
    label: "When",
    icon: "clock",
    directions: ["Newest first", "Oldest first"],
    key: (incident) => incident.minutesAgo,
    descending: true,
  },
  sev: {
    label: "Severity",
    icon: "shield",
    directions: ["Most severe first", "Least severe first"],
    key: (incident) => riskRank(incident.severity),
    descending: true,
  },
  by: {
    label: "Started by",
    icon: "user",
    directions: ["A → Z", "Z → A"],
    key: ({ startedBy }) => startedBy?.toLowerCase() ?? null,
  },
};

function IncidentsTable({ rows, target }: { rows: readonly AgentIncident[]; target?: string }) {
  const router = useRouter();
  const props = useMemo<PropMap<AgentIncident>>(
    () => ({
      sev: {
        type: "select",
        label: "Severity",
        icon: "shield",
        get: ({ severity }) => [severity],
        options: riskKeys.map((risk) => [risk, risks[risk]]),
        tag: (value, label) => (
          <>
            <i className={`fs-sq ${value}`} />
            <span className="nm">{label}</span>
          </>
        ),
      },
      to: {
        type: "select",
        label: "Called",
        icon: "app",
        get: (incident) => [incident.target],
        options: optionsOf(rows.map((incident) => incident.target)),
        tag: appTag,
      },
      title: {
        type: "select",
        label: "What happened",
        icon: "alert",
        get: ({ title }) => [title],
        options: optionsOf(rows.map(({ title }) => title)),
      },
    }),
    [rows],
  );
  return (
    <DataGrid
      inner
      storageKey="adna.agent.incidents.2"
      noun={["incident", "incidents"]}
      rows={rows}
      getRowId={(incident) => incident.id}
      columns={incidentColumns}
      props={props}
      sorts={incidentSorts}
      defaultSort={{ key: "time", direction: 1 }}
      initialFilters={target ? { to: [target] } : undefined}
      pageSize={10}
      searchText={({ title, intentId, target: called, startedBy }) =>
        [title, intentId, called, startedBy ?? ""].join(" ")
      }
      searchLabel="Search incidents"
      onRowOpen={(incident) => router.push(intentHref(incident.intentId))}
      emptyText="No incidents in this range"
    />
  );
}

const credentialSorts: SortMap<AgentCredential> = {
  last: {
    label: "Last used",
    icon: "clock",
    directions: ["Newest first", "Oldest first"],
    key: (credential) => credential.lastUsedMinutesAgo,
    descending: true,
  },
  cnt: {
    label: "Intents",
    icon: "hash",
    directions: ["Most first", "Fewest first"],
    key: (credential) => -credential.intents,
    descending: true,
  },
};

const credentialStatuses = {
  active: "Active",
  flagged: "Flagged",
  compromised: "Compromised",
} as const;

function CredentialsTable({
  rows,
  canManage,
}: {
  rows: readonly AgentCredential[];
  canManage: boolean;
}) {
  const columns: GridColumn<AgentCredential>[] = [
    {
      id: "id",
      header: "Credential",
      width: "minmax(220px, 1fr)",
      cellClassName: "fa-2",
      cell: ({ id }) => (
        <b className="fa-cr">
          <Icon name="key" />
          <code title={id}>{shortHash(id)}</code>
          <CopyButton value={id} what="Credential ID" />
        </b>
      ),
    },
    {
      id: "method",
      header: "Method",
      width: "112px",
      cell: ({ method }) => method || <span className="ix-nil">—</span>,
    },
    {
      id: "app",
      header: "Used for",
      width: "168px",
      cellClassName: "c-apps",
      cell: ({ apps }) => <AppsCell names={apps} />,
    },
    {
      id: "cnt",
      header: "Intents",
      width: "96px",
      tip: "Intents this agent used it in, all time.",
      sort: "cnt",
      cell: ({ intents }) => formatNumber(intents),
    },
    {
      id: "status",
      header: "Status",
      width: "124px",
      cell: ({ status }) => (
        <span className={status === "active" ? undefined : "red"}>
          {credentialStatuses[status]}
        </span>
      ),
    },
    {
      id: "last",
      header: "Last used",
      width: "116px",
      sort: "last",
      cell: ({ lastUsedMinutesAgo }) =>
        lastUsedMinutesAgo === null ? (
          <span className="ix-nil">—</span>
        ) : (
          formatMinutesAgo(lastUsedMinutesAgo)
        ),
    },
    ...(canManage
      ? [
          {
            id: "act",
            header: "",
            width: "164px",
            pinned: true,
            cell: (credential: AgentCredential) => <CredentialAction credential={credential} />,
          },
        ]
      : []),
  ];

  return (
    <DataGrid
      inner
      bare
      storageKey="adna.agent.creds.2"
      noun={["credential", "credentials"]}
      rows={rows}
      getRowId={(credential) => credential.id}
      columns={columns}
      sorts={credentialSorts}
      defaultSort={{ key: "last", direction: 1 }}
      searchText={noSearch}
      searchLabel="Search credentials"
      emptyText="No credentials recorded"
    />
  );
}

function CredentialAction({ credential: { id, status } }: { credential: AgentCredential }) {
  const { confirm } = useOverlays();
  const [save, isSaving] = useSave();
  const name = shortHash(id);

  if (status !== "active")
    return (
      <Button
        aria-label={`Set credential ${name} to active`}
        disabled={isSaving}
        onClick={() => save(() => setCredentialStatus(id, "active"), "Credential set to active")}
      >
        Set to active
      </Button>
    );

  const report = async () => {
    const isSure = await confirm({
      title: "Mark this credential as compromised?",
      body: `Every intent that uses ${name} gets a warning. It doesn’t stop the calls: also replace the key in the app.`,
      action: "Mark as compromised",
      destructive: true,
    });
    if (isSure)
      save(
        () => setCredentialStatus(id, "compromised"),
        "Credential marked as compromised",
        () => setCredentialStatus(id, "active"),
      );
  };
  return (
    <Button
      aria-label={`Mark credential ${name} as compromised`}
      disabled={isSaving}
      onClick={report}
    >
      Mark compromised
    </Button>
  );
}

const scoreColumn = (
  id: "trust" | "intent" | "policy" | "hallucination",
  header: string,
  width = "124px",
): GridColumn<TrustScore> => ({
  id,
  header,
  width,
  sort: id,
  // As the API sends it: its scale isn't documented.
  cell: (score) => Number(score[id].toFixed(2)),
});

const trustColumns: GridColumn<TrustScore>[] = [
  {
    id: "target",
    header: "Called",
    width: "minmax(220px, 1fr)",
    tip: "The app or agent CBAC scored its calls to.",
    cellClassName: "c-apps",
    cell: ({ target }) => <AppsCell names={[target]} />,
  },
  scoreColumn("trust", "Trust"),
  scoreColumn("intent", "Intent"),
  scoreColumn("policy", "Policy"),
  scoreColumn("hallucination", "Hallucination", "136px"),
];

const scoreSort = (id: "trust" | "intent" | "policy" | "hallucination", label: string) => ({
  label,
  icon: "percent" as const,
  directions: ["Lowest first", "Highest first"] as const,
  key: (score: TrustScore) => score[id],
});

const trustSorts: SortMap<TrustScore> = {
  trust: scoreSort("trust", "Trust"),
  intent: scoreSort("intent", "Intent"),
  policy: scoreSort("policy", "Policy"),
  hallucination: scoreSort("hallucination", "Hallucination"),
};

/** The CBAC service's scores, one row for everything the agent called. */
function TrustTable({ rows }: { rows: readonly TrustScore[] }) {
  return (
    <DataGrid
      inner
      bare
      storageKey="adna.agent.trust"
      noun={["score", "scores"]}
      rows={rows}
      getRowId={(score) => score.id}
      columns={trustColumns}
      sorts={trustSorts}
      defaultSort={{ key: "trust", direction: 1 }}
      searchText={noSearch}
      searchLabel="Search trust scores"
      emptyText="No scores"
    />
  );
}
