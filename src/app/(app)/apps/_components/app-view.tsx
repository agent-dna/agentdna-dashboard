"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";

import { DataGrid, type GridColumn } from "@/components/ix/grid/data-grid";
import type { GridGroup, PropMap, SortMap } from "@/components/ix/grid/model";
import { Tabs } from "@/components/ix/tabs";
import { MenuButton, MenuCheck } from "@/components/overlays/menu";
import { useOverlays } from "@/components/overlays/overlay-context";
import { useSave } from "@/components/overlays/use-save";
import { CopyButton } from "@/components/ui/copy-button";
import { Icon } from "@/components/ui/icon";
import { Segmented } from "@/components/ui/segmented";
import { setCredentialStatus, setResourceTrust } from "@/lib/api/actions";
import type { AppDetail, AppTrust, Credential, CredentialStatus } from "@/lib/api/apps";
import { formatCount, formatNumber, formatTimeAgo } from "@/lib/format";
import { agentHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { trustLabels } from "../_lib/app-list";
import { AppTile } from "./app-tile";

type StatusTab = "all" | CredentialStatus;

const statuses = {
  active: "Active",
  flagged: "Flagged",
  compromised: "Compromised",
} as const satisfies Record<CredentialStatus, string>;
const statusKeys = ["active", "flagged", "compromised"] as const;
const trustKeys = ["Trusted", "Unreviewed", "Flagged"] as const;

const shortId = (id: string) => (id.length > 18 ? `${id.slice(0, 10)}…${id.slice(-4)}` : id);
const uniqueOptions = (values: readonly string[]) =>
  [...new Set(values)].map((value) => [value, value] as const);
const lastUsed = ({ usage }: Credential) =>
  usage?.lastUsedAt ? Date.parse(usage.lastUsedAt) : null;

const sorts: SortMap<Credential> = {
  last: {
    label: "Last used",
    icon: "clock",
    directions: ["Newest first", "Oldest first"],
    key: (row) => {
      const time = lastUsed(row);
      return time === null ? null : -time;
    },
    descending: true,
  },
  intents: {
    label: "Intents",
    icon: "hash",
    directions: ["Most first", "Fewest first"],
    key: (row) => -row.intents,
    descending: true,
  },
  method: {
    label: "Auth method",
    icon: "key",
    directions: ["A → Z", "Z → A"],
    key: (row) => row.method.toLowerCase(),
  },
};

const groups: Record<string, GridGroup<Credential>> = {
  method: { label: "Auth method", of: ({ method }) => ({ rank: method, label: method }) },
  status: {
    label: "Status",
    of: ({ status }) => ({ rank: statusKeys.indexOf(status), label: statuses[status] }),
  },
};

function columnsFor(
  now: number,
  onStatus: ((credential: Credential, status: CredentialStatus) => void) | undefined,
): GridColumn<Credential>[] {
  const columns: GridColumn<Credential>[] = [
    {
      id: "id",
      header: "Credential",
      width: "minmax(204px, 1fr)",
      tip: "The ID of the credential, and the agents that present it, here or to another app.",
      locked: true,
      cellClassName: "fa-2",
      cell: ({ id, agents, usage, status }) => (
        <>
          <b className="fa-cr">
            <Icon name="key" className={cn(status === "compromised" && "red")} />
            <code title={id}>{shortId(id)}</code>
            <CopyButton value={id} what="Credential ID" />
          </b>
          <em title={agents?.map(({ name }) => name).join(", ")}>
            {agents?.length
              ? agents.map(({ did, name }, index) => (
                  <span key={did}>
                    {index ? ", " : null}
                    <Link className="apx-ag" href={agentHref(did)} title={`Open ${name}`}>
                      {name}
                    </Link>
                  </span>
                ))
              : usage
                ? formatCount(usage.agents, "agent")
                : null}
          </em>
        </>
      ),
    },
    {
      id: "method",
      header: "Auth method",
      width: "128px",
      sort: "method",
      cell: (row) => row.method,
    },
    {
      id: "status",
      header: "Status",
      width: "116px",
      cell: ({ status }) => (
        <span
          className={cn(
            status === "active" ? "acc-on" : "acc-off",
            status === "compromised" && "red",
          )}
        >
          {statuses[status]}
        </span>
      ),
    },
    {
      id: "intents",
      header: "Intents",
      width: "88px",
      tip: "Intents it was used in for this app, all time.",
      sort: "intents",
      cell: ({ intents }) => (
        <span className={cn("fa-n", !intents && "faint")}>{formatNumber(intents)}</span>
      ),
    },
    {
      id: "people",
      header: "People",
      width: "80px",
      tip: "People whose intents used it, here or for another app.",
      cell: ({ usage }) =>
        usage ? (
          <span className="fa-n">{formatNumber(usage.people)}</span>
        ) : (
          <span className="ix-nil">—</span>
        ),
    },
    {
      id: "last",
      header: "Last used",
      width: "108px",
      tip: "Here or for another app.",
      sort: "last",
      cell: ({ usage }) =>
        usage?.lastUsedAt ? (
          formatTimeAgo(usage.lastUsedAt, now)
        ) : (
          <span className="ix-nil">—</span>
        ),
    },
  ];
  if (onStatus)
    columns.push({
      id: "change",
      header: "",
      width: "120px",
      pinned: true,
      cell: (credential) => (
        <MenuButton
          className="btn"
          menuLabel="Status of the credential"
          align="right"
          width={200}
          aria-label={`Change status of ${shortId(credential.id)}`}
          content={(close) =>
            statusKeys.map((status) => (
              <button
                key={status}
                type="button"
                className="mi"
                aria-pressed={status === credential.status}
                onClick={() => {
                  close();
                  if (status !== credential.status) onStatus(credential, status);
                }}
              >
                {statuses[status]}
                {status === credential.status ? <MenuCheck /> : null}
              </button>
            ))
          }
        >
          Change
          <Icon name="chevD" />
        </MenuButton>
      ),
    });
  return columns;
}

/** The chosen app: whether it is trusted, and the credentials used for it. */
export function AppView({
  app,
  canChange,
  now,
}: {
  app: AppDetail;
  /** Only admins may change trust and credentials. */
  canChange: boolean;
  now: number;
}) {
  const [save, isSaving] = useSave();
  const { id, name, host, trust, credentials } = app;

  const changeTrust = (next: AppTrust) => {
    if (next === trust || isSaving) return;
    save(
      () => setResourceTrust(id, next),
      <>
        {name} is now {trustLabels[next].toLowerCase()}{" "}
        <span className="muted">
          · {next === "Trusted" ? "calls to it no longer give" : "calls to it give"} a warning
        </span>
      </>,
      () => setResourceTrust(id, trust),
    );
  };

  return (
    <section className="apx-side" aria-label="Credentials">
      <div className="apx-hd">
        <AppTile name={name} host={host} />
        <div className="ct">
          <h2>{name}</h2>
          <p>
            <span className="mono" title={id}>
              {host}
            </span>
          </p>
        </div>
        {canChange ? (
          <Segmented
            label="Trust"
            options={trustKeys.map((value) => ({ value, label: trustLabels[value] }))}
            value={trust}
            onChange={changeTrust}
          />
        ) : (
          <span className="tag">{trustLabels[trust]}</span>
        )}
      </div>
      {credentials.length ? (
        <Credentials app={app} canChange={canChange} now={now} />
      ) : (
        <div className="apx-none">
          <Icon name="key" />
          <b>No credentials</b>
          <span>No call to {name} used a credential.</span>
        </div>
      )}
    </section>
  );
}

function Credentials({
  app: { credentials, intentCount },
  canChange,
  now,
}: {
  app: AppDetail;
  canChange: boolean;
  now: number;
}) {
  const panelId = useId();
  const { confirm } = useOverlays();
  const [save] = useSave();
  const [tab, setTab] = useState<StatusTab>("all");

  const rows = useMemo(
    () => credentials.filter((row) => tab === "all" || row.status === tab),
    [credentials, tab],
  );
  const columns = useMemo(() => {
    const changeStatus = async ({ id, status }: Credential, next: CredentialStatus) => {
      const isConfirmed =
        next !== "compromised" ||
        (await confirm({
          title: "Mark this credential as compromised?",
          body: "Every interaction that used it gets a warning. The key itself keeps working: replace it in the app too.",
          action: "Mark compromised",
          destructive: true,
        }));
      if (!isConfirmed) return;
      save(
        () => setCredentialStatus(id, next),
        `Credential ${shortId(id)} is now ${statuses[next].toLowerCase()}`,
        () => setCredentialStatus(id, status),
      );
    };
    return columnsFor(
      now,
      canChange ? (credential, next) => void changeStatus(credential, next) : undefined,
    );
  }, [canChange, confirm, now, save]);
  const props = useMemo<PropMap<Credential>>(
    () => ({
      method: {
        type: "select",
        label: "Auth method",
        icon: "key",
        get: (row) => [row.method],
        options: uniqueOptions(credentials.map((row) => row.method)),
      },
      agent: {
        type: "select",
        label: "Agent",
        icon: "bot",
        get: (row) => row.agents?.map(({ name }) => name) ?? [],
        options: uniqueOptions(
          credentials.flatMap((row) => row.agents?.map(({ name }) => name) ?? []),
        ),
      },
      intents: {
        type: "number",
        label: "Intents",
        icon: "hash",
        get: (row) => row.intents,
        placeholder: "e.g. 10",
      },
    }),
    [credentials],
  );

  return (
    <>
      <div className="apx-tabs">
        <Tabs
          label="Status"
          tabs={[
            { value: "all" as const, label: "All credentials", count: credentials.length },
            ...statusKeys.map((value) => ({
              value,
              label: statuses[value],
              count: credentials.filter((row) => row.status === value).length,
            })),
          ]}
          value={tab}
          onValueChange={setTab}
          panelId={panelId}
        />
        <dl>
          <div>
            <dt>Intents, all time</dt>
            <dd>{formatNumber(intentCount)}</dd>
          </div>
        </dl>
      </div>
      <div id={panelId} role="tabpanel" aria-label="Credentials">
        <DataGrid
          inner
          storageKey="adna.apps.creds"
          noun={["credential", "credentials"]}
          quiet
          pageSize={20}
          rows={rows}
          getRowId={(row) => row.id}
          columns={columns}
          props={props}
          sorts={sorts}
          defaultSort={{ key: "last", direction: 1 }}
          groups={groups}
          searchText={(row) =>
            [row.id, ...(row.agents ?? []).map(({ name }) => name), row.method, row.status].join(
              " ",
            )
          }
          searchLabel="Search credentials"
          emptyText="No credentials here"
        />
      </div>
    </>
  );
}
