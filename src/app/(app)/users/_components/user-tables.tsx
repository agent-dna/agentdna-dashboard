"use client";

import { useRouter } from "next/navigation";

import { Badge, CodeBadge, MoreBadge } from "@/components/ix/badge";
import { DataGrid, type GridColumn } from "@/components/ix/grid/data-grid";
import { type GridSort, optionsOf, type PropMap, type SortMap } from "@/components/ix/grid/model";
import { useOverlays } from "@/components/overlays/overlay-context";
import { useSave } from "@/components/overlays/use-save";
import { RiskSquare } from "@/components/report/report-card";
import { AppLogo, shortAppName } from "@/components/ui/app-logo";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Icon } from "@/components/ui/icon";
import { riskKeys, riskRank, risks } from "@/config/checks";
import { setCredentialStatus } from "@/lib/api/actions";
import type { UserDetail, UserIncident, UserIntent } from "@/lib/api/users";
import { formatCount, formatMinutesAgo, formatNumber, percentOf } from "@/lib/format";
import { agentHref, type Period, toolHref } from "@/lib/routes";
import { useOpenIntent } from "@/lib/use-open-intent";

type Agent = UserDetail["agents"][number];
type App = UserDetail["apps"][number];
type Credential = UserDetail["credentials"][number];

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

function AppCell({ name }: { name: string }) {
  return (
    <>
      <span className="ix-ap">
        <AppLogo name={shortAppName(name)} size={16} />
      </span>
      <span className="fa-el" title={name}>
        {name}
      </span>
    </>
  );
}

/** The first app and how many more. */
function AppsCell({ apps: [first, ...rest] }: { apps: readonly string[] }) {
  if (!first) return <span className="ix-nil">—</span>;
  return (
    <>
      <AppCell name={first} />
      {rest.length ? <MoreBadge count={rest.length} title={rest.join(", ")} /> : null}
    </>
  );
}

const appTag = (app: string) => (
  <>
    <AppLogo name={shortAppName(app)} size={16} />
    <span className="nm">{app}</span>
  </>
);

const newestFirst = <Row extends { minutesAgo: number }>(): GridSort<Row> => ({
  label: "When",
  icon: "clock",
  directions: ["Newest first", "Oldest first"],
  key: (row) => row.minutesAgo,
  descending: true,
});

// ---- Intents ----

function ResultBadge({ hasIncident }: { hasIncident: boolean }) {
  return (
    <Badge tone={hasIncident ? "blocked" : "successful"}>
      {hasIncident ? "Incident" : "Successful"}
    </Badge>
  );
}

const intentColumns: GridColumn<UserIntent>[] = [
  {
    id: "prompt",
    header: "Prompt",
    width: "minmax(240px, 1fr)",
    tip: "What they asked for.",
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
    id: "app",
    header: "Apps",
    width: "176px",
    cellClassName: "c-apps",
    cell: ({ apps }) => <AppsCell apps={apps} />,
  },
  {
    id: "by",
    header: "Started by",
    width: "148px",
    tip: "Them, or someone who used an agent they deployed.",
    cell: ({ startedBy }) => (
      <span className="fa-el" title={startedBy}>
        {startedBy}
      </span>
    ),
  },
  {
    id: "inter",
    header: "Interactions",
    width: "112px",
    sort: "inter",
    cellClassName: "fa-n",
    cell: ({ interactions }) => formatNumber(interactions),
  },
  {
    id: "res",
    header: "Result",
    width: "112px",
    cell: ({ incidents }) => <ResultBadge hasIncident={incidents > 0} />,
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

const intentSorts: SortMap<UserIntent> = {
  time: newestFirst(),
  inter: {
    label: "Interactions",
    icon: "hash",
    directions: ["Most first", "Fewest first"],
    key: (intent) => -intent.interactions,
    descending: true,
  },
};

const intentProps = (rows: readonly UserIntent[]): PropMap<UserIntent> => ({
  res: {
    type: "select",
    label: "Result",
    icon: "alert",
    get: ({ incidents }) => [incidents ? "incident" : "successful"],
    options: [
      ["successful", "Successful"],
      ["incident", "Incident"],
    ],
    tag: (value) => <ResultBadge hasIncident={value === "incident"} />,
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
  inter: {
    type: "number",
    label: "Interactions",
    icon: "hash",
    get: ({ interactions }) => interactions,
    placeholder: "e.g. 5",
  },
});

export function UserIntentsTable({ intents }: { intents: UserIntent[] }) {
  const openIntent = useOpenIntent();
  return (
    <DataGrid
      inner
      storageKey="adna.user.intentlist"
      noun={["intent", "intents"]}
      rows={intents}
      pageSize={10}
      getRowId={(intent) => intent.id}
      columns={intentColumns}
      props={intentProps(intents)}
      sorts={intentSorts}
      defaultSort={{ key: "time", direction: 1 }}
      searchText={({ id, prompt, startedBy, apps }) => [id, prompt, startedBy, ...apps].join(" ")}
      searchLabel="Search intents"
      onRowOpen={(intent) => openIntent(intent.id)}
      emptyText="No intents in this period"
    />
  );
}

// ---- Incidents ----

const incidentColumns: GridColumn<UserIncident>[] = [
  {
    id: "prompt",
    header: "Prompt",
    width: "minmax(240px, 1fr)",
    tip: "What they asked for.",
    locked: true,
    cellClassName: "fa-2",
    cell: ({ intentId, prompt }) => (
      <>
        <b title={prompt}>{prompt}</b>
        <em className="mono">{intentId}</em>
      </>
    ),
  },
  {
    id: "agent",
    header: "Agent",
    width: "176px",
    tip: "The agent whose call went wrong.",
    cell: ({ agent }) => (
      <span className="fa-el max-w-full" title={agent.name}>
        {agent.name}
      </span>
    ),
  },
  {
    id: "code",
    header: "Incident",
    width: "232px",
    cellClassName: "c-code",
    cell: ({ error }) => (
      <>
        <CodeBadge severity={error.level} title={`${error.code}: ${error.name}`}>
          {error.code}
        </CodeBadge>
        <span className="lb">{error.name}</span>
      </>
    ),
  },
  {
    id: "sev",
    header: "Severity",
    width: "104px",
    sort: "sev",
    cell: ({ severity }) => (
      <>
        <RiskSquare risk={severity} />
        {risks[severity]}
      </>
    ),
  },
  {
    id: "app",
    header: "App",
    width: "160px",
    tip: "The app the call was made to.",
    hidden: true,
    cellClassName: "c-apps",
    cell: ({ app }) => <AppsCell apps={app === null ? [] : [app]} />,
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

const incidentSorts: SortMap<UserIncident> = {
  time: newestFirst(),
  sev: {
    label: "Severity",
    icon: "shield",
    directions: ["Most severe first", "Least severe first"],
    key: ({ severity }) => riskRank(severity),
    descending: true,
  },
};

function incidentProps(rows: readonly UserIncident[]): PropMap<UserIncident> {
  const codes = new Map(rows.map(({ error }) => [String(error.code), error]));
  // By id: two agents can share a name.
  const agents = new Map(rows.map(({ agent }) => [agent.id, agent.name]));
  return {
    sev: {
      type: "select",
      label: "Severity",
      icon: "shield",
      get: ({ severity }) => [severity],
      options: riskKeys.map((risk) => [risk, risks[risk]]),
    },
    code: {
      type: "select",
      label: "Incident code",
      icon: "alert",
      get: ({ error }) => [String(error.code)],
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
    agent: {
      type: "select",
      label: "Agent",
      icon: "bot",
      get: ({ agent }) => [agent.id],
      options: [...agents].sort(([, a], [, b]) => a.localeCompare(b)),
    },
    app: {
      type: "select",
      label: "App",
      icon: "app",
      get: ({ app }) => (app === null ? [] : [app]),
      options: optionsOf(rows.flatMap(({ app }) => app ?? [])),
      tag: appTag,
    },
  };
}

export function UserIncidentsTable({ incidents }: { incidents: UserIncident[] }) {
  const openIntent = useOpenIntent();
  return (
    <DataGrid
      inner
      storageKey="adna.user.incidentlist"
      noun={["incident", "incidents"]}
      rows={incidents}
      pageSize={10}
      getRowId={(incident) => incident.id}
      columns={incidentColumns}
      props={incidentProps(incidents)}
      sorts={incidentSorts}
      defaultSort={{ key: "time", direction: 1 }}
      searchText={({ intentId, prompt, agent, app, error }) =>
        [intentId, prompt, agent.name, app ?? "", error.code, error.name].join(" ")
      }
      searchLabel="Search incidents"
      onRowOpen={(incident) => openIntent(incident.intentId)}
      emptyText="No incidents in this period"
    />
  );
}

// ---- Agents, credentials and apps: short tables with every row and no toolbar ----

const byNumber = <Row,>(label: string, value: (row: Row) => number): GridSort<Row> => ({
  label,
  icon: "hash",
  directions: ["Most first", "Fewest first"],
  key: (row) => -value(row),
  descending: true,
});
const byName = <Row extends { name: string }>(label: string): GridSort<Row> => ({
  label,
  icon: "text",
  directions: ["A → Z", "Z → A"],
  key: (row) => row.name.toLowerCase(),
});

const agentSorts: SortMap<Agent> = {
  cnt: byNumber("Calls", (agent) => agent.calls),
  inc: byNumber("Incidents", (agent) => agent.incidents),
  name: byName("Agent"),
};

const agentColumns: GridColumn<Agent>[] = [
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
    id: "mine",
    header: "Deployed by",
    width: "168px",
    cell: ({ deployedBy, isDeployedByUser }) =>
      isDeployedByUser ? (
        "This user"
      ) : (
        <span className="faint fa-el">{deployedBy ?? "Unknown"}</span>
      ),
  },
  {
    id: "cnt",
    header: "Calls",
    width: "128px",
    tip: "This user’s own calls to the agent in this period.",
    sort: "cnt",
    cellClassName: "fa-n",
    cell: ({ calls }) => (calls ? formatNumber(calls) : <span className="faint">Not called</span>),
  },
  {
    id: "inc",
    header: "Incidents",
    width: "128px",
    tip: "Only the ones in this user’s intents.",
    sort: "inc",
    cellClassName: "fa-n",
    cell: ({ incidents }) =>
      incidents ? formatNumber(incidents) : <span className="ix-nil">—</span>,
  },
  openColumn,
];

export function UserAgentsTable({ agents, range }: { agents: Agent[]; range: Period }) {
  const router = useRouter();
  return (
    <DataGrid
      inner
      bare
      storageKey="adna.user.agents"
      noun={["agent", "agents"]}
      rows={agents}
      pageSize={Math.max(1, agents.length)}
      getRowId={(agent) => agent.id}
      columns={agentColumns}
      sorts={agentSorts}
      defaultSort={{ key: "cnt", direction: 1 }}
      searchText={(agent) => agent.name}
      searchLabel="Search agents"
      onRowOpen={(agent) => router.push(agentHref(agent.id, { range }))}
      emptyText="No agents"
    />
  );
}

const credentialSorts: SortMap<Credential> = {
  last: {
    label: "Last used",
    icon: "clock",
    directions: ["Newest first", "Oldest first"],
    key: (credential) => credential.lastUsedMinutesAgo,
    descending: true,
  },
};

const credentialStatuses = {
  active: <span className="acc-on">Active</span>,
  flagged: <Badge tone="warning">Flagged</Badge>,
  compromised: <Badge tone="blocked">Compromised</Badge>,
} as const;

export function UserCredentialsTable({
  credentials,
  canManage,
}: {
  credentials: Credential[];
  canManage: boolean;
}) {
  const { confirm } = useOverlays();
  const [save, isSaving] = useSave();

  const change = async ({ id, status }: Credential) => {
    if (status !== "active")
      return save(() => setCredentialStatus(id, "active"), "Credential marked active");
    const isSure = await confirm({
      title: "Mark this credential as compromised?",
      body: "Every call with it gets a warning, also from other people and agents that use it.",
      action: "Mark compromised",
      destructive: true,
    });
    if (isSure)
      save(
        () => setCredentialStatus(id, "compromised"),
        "Credential marked compromised",
        () => setCredentialStatus(id, status),
      );
  };

  const columns: GridColumn<Credential>[] = [
    {
      id: "id",
      header: "Credential",
      width: "minmax(216px, 1fr)",
      cellClassName: "fa-2",
      cell: ({ id }) => (
        <b className="fa-cr">
          <Icon name="key" />
          <code title={id}>
            {id.slice(0, 10)}…{id.slice(-6)}
          </code>
          <CopyButton value={id} what="Credential" />
        </b>
      ),
    },
    {
      id: "method",
      header: "Auth method",
      width: "120px",
      cell: ({ method }) => method || <span className="ix-nil">—</span>,
    },
    {
      id: "app",
      header: "Used for",
      width: "176px",
      cellClassName: "c-apps",
      cell: ({ apps }) => <AppsCell apps={apps} />,
    },
    {
      id: "intents",
      header: "Intents",
      width: "88px",
      tip: "Since the beginning, not only in this period.",
      cellClassName: "fa-n",
      cell: ({ intents }) => formatNumber(intents),
    },
    {
      id: "status",
      header: "Status",
      width: "124px",
      cell: ({ status }) => credentialStatuses[status],
    },
    {
      id: "last",
      header: "Last used",
      width: "116px",
      sort: "last",
      cell: ({ lastUsedMinutesAgo }) =>
        lastUsedMinutesAgo === null ? (
          <span className="faint">Unknown</span>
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
            cell: (credential: Credential) => (
              <Button disabled={isSaving} onClick={() => change(credential)}>
                {credential.status === "active" ? "Mark compromised" : "Mark active"}
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <DataGrid
      inner
      bare
      storageKey="adna.user.creds"
      noun={["credential", "credentials"]}
      rows={credentials}
      pageSize={Math.max(1, credentials.length)}
      getRowId={(credential) => credential.id}
      columns={columns}
      sorts={credentialSorts}
      defaultSort={{ key: "last", direction: 1 }}
      searchText={(credential) => credential.id}
      searchLabel="Search credentials"
      emptyText="No credentials"
    />
  );
}

const appSorts: SortMap<App> = {
  cnt: byNumber("Intents", (app) => app.intents),
  app: byName("App"),
};

const appColumns = (intents: number): GridColumn<App>[] => [
  {
    id: "app",
    header: "App",
    width: "minmax(200px, 1fr)",
    sort: "app",
    cellClassName: "c-apps",
    cell: ({ name }) => <AppCell name={name} />,
  },
  {
    id: "agents",
    header: "Through",
    width: "120px",
    tip: "The agents this user called to reach it.",
    cell: ({ agents }) => formatCount(agents, "agent"),
  },
  {
    id: "cnt",
    header: "Intents",
    width: "112px",
    sort: "cnt",
    cellClassName: "fa-n",
    cell: (app) => formatNumber(app.intents),
  },
  {
    id: "share",
    header: "Share",
    width: "220px",
    tip: "Share of this user’s intents that used the app.",
    cellClassName: "fa-sh",
    cell: (app) => {
      const share = Math.round(percentOf(app.intents, intents));
      return (
        <>
          <i>
            <s style={{ width: `${share}%` }} />
          </i>
          {share}%
        </>
      );
    },
  },
  openColumn,
];

export function UserAppsTable({
  apps,
  intents,
  range,
}: {
  apps: App[];
  intents: number;
  range: Period;
}) {
  const router = useRouter();
  return (
    <DataGrid
      inner
      bare
      storageKey="adna.user.apps"
      noun={["app", "apps"]}
      rows={apps}
      pageSize={Math.max(1, apps.length)}
      getRowId={(app) => app.id}
      columns={appColumns(intents)}
      sorts={appSorts}
      defaultSort={{ key: "cnt", direction: 1 }}
      searchText={(app) => app.name}
      searchLabel="Search apps"
      onRowOpen={(app) => router.push(toolHref(app.id, range))}
      emptyText="No apps in this period"
    />
  );
}
