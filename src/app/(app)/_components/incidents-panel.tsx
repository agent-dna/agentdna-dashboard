"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { risks, riskRank } from "@/config/checks";
import { MenuButton, MenuCheck } from "@/components/overlays/menu";
import { useTooltip } from "@/components/overlays/tooltip";
import { Icon } from "@/components/ui/icon";
import type { HomeIncident, HomeReport } from "@/lib/api/home";
import { formatCount, formatNumber } from "@/lib/format";
import { intentHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

const ROWS = 4;

const sorts = {
  newest: {
    label: "Newest",
    compare: (a: HomeIncident, b: HomeIncident) => a.minutesAgo - b.minutesAgo,
  },
  severity: {
    label: "Severity",
    compare: (a: HomeIncident, b: HomeIncident) =>
      riskRank(a.severity) - riskRank(b.severity) || a.minutesAgo - b.minutesAgo,
  },
};
type SortKey = keyof typeof sorts;
const sortKeys: readonly SortKey[] = ["newest", "severity"];

/** Right half of the top card: the latest incidents, by error. */
export function IncidentsPanel({ report, label }: { report: HomeReport; label: string }) {
  const router = useRouter();
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState<SortKey>("newest");

  const total = report.incidents;
  const categories = [{ key: "all", label: "All", count: total }, ...report.incidentCategories];
  const count = categories.find(({ key }) => key === category)?.count ?? 0;
  const rows = report.latestIncidents
    .filter((incident) => category === "all" || incident.category === category)
    .sort(sorts[sort].compare)
    .slice(0, ROWS);

  return (
    <div className="right">
      <div className="ihead">
        <span className="card-title">Incidents</span>
        <span className="card-sub">
          <span className="num">{formatNumber(total)}</span> {label}
        </span>
        <MenuButton
          className="isort"
          menuLabel="Sort"
          align="right"
          width={180}
          content={(close) => (
            <>
              <div className="ptitle">Sort</div>
              {sortKeys.map((key) => (
                <button
                  key={key}
                  type="button"
                  className="mi"
                  aria-pressed={sort === key}
                  onClick={() => {
                    setSort(key);
                    close();
                  }}
                >
                  {sorts[key].label}
                  {sort === key ? <MenuCheck /> : null}
                </button>
              ))}
            </>
          )}
        >
          {sorts[sort].label}
          <Icon name="chevD" />
        </MenuButton>
      </div>
      <div className="ipills" role="group" aria-label="Incident type">
        {categories.map(({ key, label: name, count: incidents }) => (
          <button
            key={key}
            type="button"
            className="ipill"
            aria-pressed={category === key}
            onClick={() => setCategory(key)}
          >
            {name}
            <span className="n num">{formatNumber(incidents)}</span>
          </button>
        ))}
      </div>
      <div className="itbl" role="table" aria-label="Latest incidents">
        <div className="ith" role="row">
          <span role="columnheader">Incident and prompt</span>
          <span role="columnheader">Agents → Apps</span>
          <span role="columnheader">When</span>
        </div>
        {rows.map((incident, index) => (
          <div
            key={incident.id}
            className="itr"
            role="row"
            style={{ "--r": index }}
            onClick={() => router.push(intentHref(incident.intentId))}
          >
            <span role="cell">
              <span
                className={cn("rk2", incident.severity)}
                title={`${risks[incident.severity]} risk`}
              >
                {incident.severity}
              </span>
              <span className="ie">
                <b>
                  <Link
                    href={intentHref(incident.intentId)}
                    onClick={(event) => event.stopPropagation()}
                  >
                    {incident.error}
                  </Link>
                </b>
                <span>“{incident.prompt}”</span>
              </span>
            </span>
            <span className="iaa" role="cell">
              <Stops incident={incident} kind="agents" />
              <Icon name="arrow" className="to" />
              <Stops incident={incident} kind="apps" />
            </span>
            <span className="it num" role="cell">
              {shortAge(incident.minutesAgo)}
            </span>
          </div>
        ))}
      </div>
      <div className="ifoot">
        <span>
          {rows.length} of {formatCount(count, "incident")}
        </span>
        <Link className="link" href="/incidents">
          View all incidents
          <Icon name="arrow" />
        </Link>
      </div>
    </div>
  );
}

const shortAge = (minutes: number) =>
  minutes < 60
    ? `${Math.max(1, Math.round(minutes))}m`
    : minutes < 2880
      ? `${Math.round(minutes / 60)}h`
      : `${Math.round(minutes / 1440)}d`;

/** "Finance Ops Agent" → "Finance Ops", but "Mail Agent" stays. */
function shortName(name: string) {
  const short = name.replace(/ Agent$/, "");
  return short.includes(" ") ? short : name;
}

/** The first agent or app and how many more. All of them are in the tooltip. */
function Stops({ incident, kind }: { incident: HomeIncident; kind: "agents" | "apps" }) {
  const tooltip = useTooltip();
  const isApp = kind === "apps";
  const [first, ...rest] = incident[kind];
  if (!first) return <span className="grp">—</span>;

  const list = (
    <>
      <div className="t">{formatCount(rest.length + 1, isApp ? "app" : "agent")}</div>
      {[first, ...rest].map((name) => (
        <div key={name} className="li">
          <Icon name={isApp ? "app" : "agent"} />
          <span>{name}</span>
        </div>
      ))}
    </>
  );

  return (
    <span
      className="grp"
      onPointerEnter={(event) => tooltip.show(list, event.currentTarget)}
      onPointerLeave={tooltip.hide}
    >
      <span>{isApp ? first : shortName(first)}</span>
      {rest.length ? <span className="pl">+{rest.length}</span> : null}
      <span className="sr-only">{rest.map((name) => `, ${name}`)}</span>
    </span>
  );
}
