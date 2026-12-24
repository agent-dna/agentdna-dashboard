"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { optionsOf } from "@/components/ix/grid/model";
import { DataGrid, type GridColumn } from "@/components/ix/grid/data-grid";
import type { GridSort, PropMap, SortMap } from "@/components/ix/grid/model";
import { Tabs } from "@/components/ix/tabs";
import { Report, ReportCard, ReportFact, RiskSquare, Trend } from "@/components/report/report-card";
import { useOverlays } from "@/components/overlays/overlay-context";
import { Icon } from "@/components/ui/icon";
import type { User, UserList } from "@/lib/api/users";
import { formatMinutesAgo, formatNumber, percentOf, shortenId } from "@/lib/format";
import { rangeLabels } from "@/lib/ranges";
import { type RangeKey, userHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { formatDay } from "../_lib";

type TabKey = "all" | "inc" | "none";

const tabs: Record<TabKey, { label: string; includes: (user: User) => boolean }> = {
  all: { label: "All users", includes: () => true },
  inc: { label: "With incidents", includes: (user) => user.incidents > 0 },
  none: { label: "No intents", includes: (user) => !user.intents },
};
const tabKeys = ["all", "inc", "none"] as const;
const TAB_PANEL = "users-table";

/** Shown instead of a number the API keeps from the viewer. */
const hidden = (
  <span className="ix-nil" title="Only admins can see this">
    —
  </span>
);

const mostFirst = (
  label: string,
  value: (user: User) => number,
  change: Partial<GridSort<User>> = {},
): GridSort<User> => ({
  label,
  icon: "hash",
  directions: ["Most first", "Fewest first"],
  key: (user) => -value(user),
  descending: true,
  ...change,
});

const sorts: SortMap<User> = {
  inc: mostFirst("Incidents", (user) => user.incidents),
  rate: mostFirst("Incident rate", (user) => user.incidentRate, {
    icon: "percent",
    directions: ["Highest first", "Lowest first"],
  }),
  intents: mostFirst("Intents", (user) => user.intents),
  agents: mostFirst("Agents", (user) => user.agents.length, { icon: "bot" }),
  last: {
    label: "Last active",
    icon: "clock",
    directions: ["Newest first", "Oldest first"],
    key: (user) => user.lastActiveMinutesAgo,
    descending: true,
  },
  joined: {
    label: "Joined",
    icon: "clock",
    directions: ["Newest first", "Oldest first"],
    key: (user) => -Date.parse(user.joinedAt),
    descending: true,
  },
  name: {
    label: "Name",
    icon: "user",
    directions: ["A → Z", "Z → A"],
    key: (user) => user.name.toLowerCase(),
  },
};

/** `average` marks the users with more than twice the average incident rate in red. */
const columnsFor = (average: number): GridColumn<User>[] => [
  {
    id: "name",
    header: "User",
    width: "minmax(200px, 1fr)",
    sort: "name",
    locked: true,
    cellClassName: "fa-who",
    cell: (user) => (
      <>
        <span className="ag-av" aria-hidden="true">
          {user.name.charAt(0)}
        </span>
        <span className="ct">
          <b>
            <span className="t">{user.name}</span>
            {user.isYou ? <span className="tag">You</span> : null}
          </b>
          <em title={user.email}>{user.email}</em>
        </span>
      </>
    ),
  },
  {
    id: "id",
    header: "User ID",
    width: "168px",
    cell: ({ dids: [did] }) =>
      did ? (
        <span className="mono fa-el" title={did}>
          {shortenId(did)}
        </span>
      ) : (
        <span className="faint">No ID yet</span>
      ),
  },
  {
    id: "agents",
    header: "Agents",
    width: "88px",
    tip: "Agents they called in this period.",
    sort: "agents",
    cellClassName: "fa-n",
    cell: ({ agents, isVisible }) => (isVisible ? formatNumber(agents.length) : hidden),
  },
  {
    id: "intents",
    header: "Intents",
    width: "96px",
    tip: "Intents they started in this period.",
    sort: "intents",
    cellClassName: "fa-n",
    cell: ({ intents, isVisible }) => (isVisible ? formatNumber(intents) : hidden),
  },
  {
    id: "inc",
    header: "Incidents",
    width: "136px",
    tip: "Calls in their intents that went wrong, and the share of intents that had one. Red = more than twice the average rate.",
    sort: "inc",
    cellClassName: "fa-2",
    cell: (user) =>
      !user.isVisible ? (
        hidden
      ) : user.incidents ? (
        <>
          <b className={cn(user.incidentRate > average * 2 && "red")}>
            {formatNumber(user.incidents)}
          </b>
          <em>{user.incidentRate.toFixed(1)}% of intents</em>
        </>
      ) : (
        <b className="none">None</b>
      ),
  },
  {
    id: "last",
    header: "Last active",
    width: "116px",
    tip: "The last time they called an agent.",
    sort: "last",
    cell: ({ lastActiveMinutesAgo, isVisible }) =>
      !isVisible ? (
        hidden
      ) : lastActiveMinutesAgo === null ? (
        <span className="faint">Never</span>
      ) : (
        formatMinutesAgo(lastActiveMinutesAgo)
      ),
  },
  {
    id: "joined",
    header: "Joined",
    width: "116px",
    sort: "joined",
    cell: ({ joinedAt }) => formatDay(joinedAt),
  },
  {
    id: "view",
    header: "",
    width: "40px",
    pinned: true,
    cellClassName: "c-view",
    cell: ({ isVisible }) =>
      isVisible ? (
        <span className="ix-go">
          <Icon family="ix-i" name="chevR" />
        </span>
      ) : null,
  },
];

export function UsersView({ list, range }: { list: UserList; range: RangeKey }) {
  const router = useRouter();
  const { toast } = useOverlays();
  const [tab, setTab] = useState<TabKey>("all");
  const { users, incidentRate: average, isWholeOrganization } = list;
  const rows = useMemo(() => users.filter(tabs[tab].includes), [users, tab]);

  const props = useMemo<PropMap<User>>(
    () => ({
      name: { type: "text", label: "Name", icon: "user", get: (user) => user.name },
      // Filters on numbers the viewer can't see would give wrong answers.
      ...(isWholeOrganization && {
        agent: {
          type: "select",
          label: "Agent",
          icon: "bot",
          get: (user) => user.agents.map((agent) => agent.name),
          options: optionsOf(users.flatMap((user) => user.agents.map((agent) => agent.name))),
        },
        inc: {
          type: "number",
          label: "Incidents",
          icon: "hash",
          get: (user) => user.incidents,
          placeholder: "e.g. 100",
        },
        rate: {
          type: "number",
          label: "Incident rate",
          icon: "percent",
          get: (user) => user.incidentRate,
          placeholder: "Percent, e.g. 5",
        },
        intents: {
          type: "number",
          label: "Intents",
          icon: "hash",
          get: (user) => user.intents,
          placeholder: "e.g. 1000",
        },
        agents: {
          type: "number",
          label: "Agents",
          icon: "hash",
          get: (user) => user.agents.length,
          placeholder: "e.g. 3",
        },
      }),
    }),
    [users, isWholeOrganization],
  );

  return (
    <>
      {isWholeOrganization ? <UsersReport list={list} range={range} /> : null}
      <section className="ix-card ag-tabs">
        <Tabs
          label="Users"
          // Without the others' numbers, only the full list makes sense.
          tabs={tabKeys
            .filter((key) => key === "all" || isWholeOrganization)
            .map((key) => ({
              value: key,
              label: tabs[key].label,
              count: users.filter(tabs[key].includes).length,
            }))}
          value={tab}
          onValueChange={setTab}
          panelId={TAB_PANEL}
        />
        <div id={TAB_PANEL} role="tabpanel" aria-label={tabs[tab].label}>
          <DataGrid
            key={tab}
            inner
            storageKey="adna.users.list"
            noun={["user", "users"]}
            rows={rows}
            pageSize={20}
            getRowId={(user) => user.id}
            columns={columnsFor(average)}
            props={props}
            sorts={sorts}
            defaultSort={{ key: "inc", direction: 1 }}
            searchText={(user) =>
              [user.name, user.email, ...user.dids, ...user.agents.map((agent) => agent.name)].join(
                " ",
              )
            }
            searchLabel="Search users or agents"
            onRowOpen={(user) =>
              user.isVisible
                ? router.push(userHref(user.id, range))
                : toast("Only admins can open other people’s pages")
            }
            emptyText="No users here"
          />
        </div>
      </section>
    </>
  );
}

function UsersReport({
  list: { users, previousIncidents, otherIncidents, incidentRate },
  range,
}: {
  list: UserList;
  range: RangeKey;
}) {
  const withIncidents = users.filter((user) => user.incidents > 0);
  const incidents = withIncidents.reduce((sum, user) => sum + user.incidents, 0);
  const count = (matches: (user: User) => boolean) => formatNumber(users.filter(matches).length);

  return (
    <Report label="Users report">
      <ReportCard label="Users" value={formatNumber(users.length)} unit="in this organization">
        <ReportFact>
          <b>{count((user) => user.intents > 0)}</b>started intents {rangeLabels[range].current}
        </ReportFact>
      </ReportCard>
      <ReportCard
        label="Users with incidents"
        value={formatNumber(withIncidents.length)}
        unit={`${Math.round(percentOf(withIncidents.length, users.length))}% of all users`}
      >
        <ReportFact>
          <RiskSquare risk="C" />
          <b>{count((user) => user.criticalIncidents > 0)}</b>had a critical one
        </ReportFact>
      </ReportCard>
      <ReportCard
        label="Their incidents"
        value={formatNumber(incidents)}
        unit={`in ${incidentRate.toFixed(1)}% of intents`}
        trend={
          <Trend
            current={incidents}
            previous={previousIncidents}
            period={rangeLabels[range].previous}
          />
        }
      >
        <ReportFact>
          {otherIncidents ? (
            <>
              <b>{formatNumber(otherIncidents)}</b>more that no user started
            </>
          ) : (
            rangeLabels[range].current
          )}
        </ReportFact>
      </ReportCard>
    </Report>
  );
}
