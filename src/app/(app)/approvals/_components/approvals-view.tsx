"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef } from "react";

import { DataGrid, type GridColumn } from "@/components/ix/grid/data-grid";
import type { PropMap, SortMap } from "@/components/ix/grid/model";
import { Tabs } from "@/components/ix/tabs";
import { Icon } from "@/components/ui/icon";
import type { ApprovalRequest, Approvals } from "@/lib/api/approvals";
import { formatCount } from "@/lib/format";
import { approvalHref } from "@/lib/routes";

import { countRestrictions, countSections, descriptionOf } from "../_lib/policy";
import { type ApprovalsTab, useApprovalChanges } from "./approval-changes";
import {
  formatAgo,
  isLate,
  NoRestrictions,
  RequestDate,
  requestTypes,
  StatusBadge,
} from "./request-text";

const tabs = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "all", label: "All requests" },
] as const satisfies readonly { value: ApprovalsTab; label: string }[];

type Row = ApprovalRequest & {
  isDraft: boolean;
  summary: string;
  sections: number;
  restrictions: number;
};

const uniqueOptions = (values: readonly string[]) =>
  [...new Set(values)].map((value) => [value, value] as const);

const sorts: SortMap<Row> = {
  requested: {
    label: "Requested",
    icon: "clock",
    directions: ["Newest first", "Oldest first"],
    key: (row) => row.requestedMinutesAgo,
    descending: true,
  },
  name: {
    label: "Agent",
    icon: "bot",
    directions: ["A → Z", "Z → A"],
    key: (row) => row.name.toLowerCase(),
  },
  createdBy: {
    label: "Created by",
    icon: "user",
    directions: ["A → Z", "Z → A"],
    key: (row) => row.createdBy.toLowerCase(),
  },
};

function columnsFor(now: number): GridColumn<Row>[] {
  return [
    {
      id: "name",
      header: "Agent",
      width: "minmax(232px, 1fr)",
      sort: "name",
      locked: true,
      cellClassName: "fa-who",
      cell: (row) => (
        <>
          <Icon name="agentsBot" />
          <span className="ct">
            <b>
              <span className="t">{row.name}</span>
              {row.isDraft ? <span className="tag">Draft</span> : null}
            </b>
            <em title={row.summary}>{row.summary}</em>
          </span>
        </>
      ),
    },
    {
      id: "by",
      header: "Created by",
      width: "140px",
      tip: "The person who sent the request, and what for.",
      sort: "createdBy",
      cellClassName: "fa-2",
      cell: (row) => (
        <>
          <b title={row.createdBy}>{row.createdBy}</b>
          <em>{requestTypes[row.type]}</em>
        </>
      ),
    },
    {
      id: "policy",
      header: "Policy",
      width: "140px",
      tip: "How long the policy is, and how many rules say what the agent must not do.",
      cellClassName: "fa-2",
      cell: (row) => (
        <>
          <b>{formatCount(row.sections, "section")}</b>
          <em>
            {row.restrictions ? (
              formatCount(row.restrictions, "restriction")
            ) : (
              <NoRestrictions label="No restrictions" />
            )}
          </em>
        </>
      ),
    },
    {
      id: "status",
      header: "Status",
      width: "112px",
      cell: (row) => <StatusBadge status={row.status} />,
    },
    {
      id: "requested",
      header: "Requested",
      width: "132px",
      tip: "Red = waiting for more than a day.",
      sort: "requested",
      cellClassName: "fa-2",
      cell: (row) => (
        <>
          <b className={isLate(row) ? "red" : undefined}>{formatAgo(row.requestedMinutesAgo)}</b>
          <em>
            <RequestDate minutesAgo={row.requestedMinutesAgo} now={now} />
          </em>
        </>
      ),
    },
    {
      id: "view",
      header: "",
      width: "40px",
      pinned: true,
      cellClassName: "c-view",
      cell: (row) => <OpenArrow id={row.id} />,
    },
  ];
}

/** Also puts focus back on the row that was opened, when the person returns to the list. */
function OpenArrow({ id }: { id: string }) {
  const { takeOpened } = useApprovalChanges();
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (takeOpened(id))
      ref.current?.closest<HTMLElement>("[role=row]")?.focus({ preventScroll: true });
  }, [id, takeOpened]);
  return (
    <span ref={ref} className="ix-go">
      <Icon family="ix-i" name="chevR" />
    </span>
  );
}

export function ApprovalsView({ approvals, now }: { approvals: Approvals; now: number }) {
  const router = useRouter();
  const { drafts, tab, setTab, markOpened } = useApprovalChanges();
  const panelId = useId();

  const all = useMemo(
    () =>
      approvals.requests.map((request): Row => ({
        ...request,
        isDraft: drafts[request.id] !== undefined,
        summary: descriptionOf(request.policy) || request.info || "No description in the policy",
        sections: countSections(request.policy),
        restrictions: countRestrictions(request.policy),
      })),
    [approvals, drafts],
  );
  const rows = useMemo(() => all.filter((row) => tab === "all" || row.status === tab), [all, tab]);
  const columns = useMemo(() => columnsFor(now), [now]);
  const props = useMemo<PropMap<Row>>(
    () => ({
      by: {
        type: "select",
        label: "Created by",
        icon: "user",
        get: (row) => [row.createdBy],
        options: uniqueOptions(rows.map((row) => row.createdBy)),
      },
      restrictions: {
        type: "select",
        label: "Restrictions",
        icon: "shield",
        get: (row) => [row.restrictions ? "yes" : "no"],
        options: [
          ["yes", "Has restrictions"],
          ["no", "None"],
        ],
      },
    }),
    [rows],
  );

  return (
    <section className="ix-card ag-tabs">
      <Tabs
        label="Status"
        tabs={tabs.map((item) => ({
          ...item,
          count: all.filter((row) => item.value === "all" || row.status === item.value).length,
        }))}
        value={tab}
        onValueChange={setTab}
        panelId={panelId}
      />
      <div id={panelId} role="tabpanel" aria-label="Requests">
        {tab === "pending" && rows.length === 0 ? (
          <div className="ix-empty">
            <b>Nothing is waiting</b>
            <span>When someone asks for an agent, the request shows up here.</span>
          </div>
        ) : (
          <DataGrid
            key={tab}
            inner
            storageKey="adna.approvals"
            noun={["request", "requests"]}
            pageSize={20}
            rows={rows}
            getRowId={(row) => row.id}
            columns={columns}
            props={props}
            sorts={sorts}
            defaultSort={{ key: "requested", direction: 1 }}
            searchText={(row) => [row.name, row.createdBy, row.id, row.agentId].join(" ")}
            searchLabel="Search requests"
            onRowOpen={(row) => {
              markOpened(row.id);
              router.push(approvalHref(row.id));
            }}
            emptyText="No requests here"
          />
        )}
      </div>
    </section>
  );
}
