"use client";

import { useMemo, useRef, useState } from "react";

import { CodeBadge, MoreBadge } from "@/components/ix/badge";
import { DataGrid, type GridColumn } from "@/components/ix/grid/data-grid";
import type { GridGroup, PropMap, SortMap } from "@/components/ix/grid/model";
import {
  CheckSwatch,
  Report,
  ReportCard,
  ReportFact,
  RiskSquare,
  Trend,
} from "@/components/report/report-card";
import { AppLogo } from "@/components/ui/app-logo";
import { Icon } from "@/components/ui/icon";
import { checkKeys, checkOrOther, checks, riskKeys, riskRank, risks } from "@/config/checks";
import type { ErrorCode, Incident, IncidentReport } from "@/lib/api/incidents";
import { formatCount, formatMinutesAgo, formatNumber, percentOf } from "@/lib/format";
import { rangeLabels } from "@/lib/ranges";
import type { RangeKey } from "@/lib/routes";
import { useOpenIntent } from "@/lib/use-open-intent";

type Row = Incident & { error: ErrorCode };

const percent = (part: number, whole: number) => `${Math.round(percentOf(part, whole))}%`;
const optionsOf = (values: readonly string[]) =>
  [...new Set(values)].sort((a, b) => a.localeCompare(b)).map((value) => [value, value] as const);

const sorts: SortMap<Row> = {
  time: {
    label: "When",
    icon: "clock",
    directions: ["Newest first", "Oldest first"],
    key: (row) => row.minutesAgo,
    descending: true,
  },
  severity: {
    label: "Severity",
    icon: "shield",
    directions: ["Most severe first", "Least severe first"],
    key: (row) => riskRank(row.severity),
    descending: true,
  },
};

const groups: Record<string, GridGroup<Row>> = {
  check: {
    label: "Raised by",
    of: ({ error }) => ({
      rank: error.check ? checkKeys.indexOf(error.check) : checkKeys.length,
      label: checkOrOther(error.check).label,
    }),
  },
  severity: {
    label: "Severity",
    of: ({ severity }) => ({ rank: riskRank(severity), label: risks[severity] }),
  },
  code: {
    label: "Incident code",
    of: ({ error }) => ({ rank: error.code, label: `${error.code} ${error.name}` }),
  },
  agent: {
    label: "Agent",
    of: ({ agents: [agent] }) => ({ rank: agent ?? "~", label: agent ?? "No agent" }),
  },
};

const columns: GridColumn<Row>[] = [
  {
    id: "prompt",
    header: "Prompt",
    width: "minmax(240px, 1fr)",
    tip: "What the person asked.",
    locked: true,
    cellClassName: "fa-2",
    cell: (row) => <b title={row.prompt}>{row.prompt}</b>,
  },
  {
    id: "code",
    header: "Incident",
    width: "216px",
    tip: "The incident code and what it means.",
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
    id: "severity",
    header: "Severity",
    width: "112px",
    sort: "severity",
    cell: ({ severity }) => (
      <>
        <RiskSquare risk={severity} />
        {risks[severity]}
      </>
    ),
  },
  {
    id: "check",
    header: "Raised by",
    width: "128px",
    tip: "The AgentDNA check that raised it. Other: the call itself failed.",
    cell: ({ error }) => (
      <>
        <CheckSwatch check={error.check} />
        {checkOrOther(error.check).label}
      </>
    ),
  },
  {
    id: "agent",
    header: "Agents",
    width: "188px",
    tip: "The agents of the call that went wrong.",
    hidden: true,
    cellClassName: "c-ag",
    cell: ({ agents }) => (
      <>
        <span className="ix-ag" title={agents.join(" → ")}>
          {agents[0] ?? "—"}
        </span>
        {agents.length > 1 ? (
          <MoreBadge count={agents.length - 1} title={agents.join(" → ")} />
        ) : null}
      </>
    ),
  },
  {
    id: "app",
    header: "Apps",
    width: "160px",
    tip: "Every app the intent called.",
    hidden: true,
    cellClassName: "c-apps",
    cell: ({ apps }) => (
      <>
        {apps.slice(0, 3).map((app) => (
          <span key={app} className="ix-ap" title={app}>
            <AppLogo name={app} />
          </span>
        ))}
        {apps.length === 1 ? <span className="fa-el">{apps[0]}</span> : null}
        {apps.length > 3 ? (
          <MoreBadge count={apps.length - 3} title={apps.slice(3).join(", ")} />
        ) : null}
      </>
    ),
  },
  {
    id: "by",
    header: "Started by",
    width: "148px",
    hidden: true,
    cell: (row) => <span className="fa-el">{row.startedBy}</span>,
  },
  {
    id: "time",
    header: "When",
    width: "104px",
    sort: "time",
    cell: (row) => formatMinutesAgo(row.minutesAgo),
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

export function IncidentsView({ report, range }: { report: IncidentReport; range: RangeKey }) {
  const openIntent = useOpenIntent();
  const tableRef = useRef<HTMLDivElement>(null);
  /** The code picked in the chart. `pick` restarts the table, even for the same code. */
  const [picked, setPicked] = useState<{ code?: string; pick: number }>({ pick: 0 });

  const rows = useMemo<Row[]>(() => {
    const codes = new Map(report.codes.map((error) => [error.code, error]));
    return report.latest.flatMap((incident) => {
      const error = codes.get(incident.code);
      return error ? [{ ...incident, error }] : [];
    });
  }, [report]);

  const props = useMemo<PropMap<Row>>(
    () => ({
      code: {
        type: "select",
        label: "Incident code",
        icon: "alert",
        get: (row) => [String(row.code)],
        options: report.codes
          .filter((error) => error.count > 0)
          .map((error) => [String(error.code), error.name]),
        tag: (value, label) => (
          <>
            <CodeBadge severity={report.codes.find((e) => String(e.code) === value)?.level ?? "l"}>
              {value}
            </CodeBadge>
            <span className="nm">{label}</span>
          </>
        ),
      },
      severity: {
        type: "select",
        label: "Severity",
        icon: "shield",
        get: (row) => [row.severity],
        options: riskKeys.map((risk) => [risk, risks[risk]]),
      },
      check: {
        type: "select",
        label: "Raised by",
        icon: "shield",
        get: (row) => [row.error.check ?? "other"],
        options: [
          ...checkKeys.map((check) => [check, checks[check].label] as const),
          ["other", checkOrOther(null).label],
        ],
      },
      agent: {
        type: "select",
        label: "Agents",
        icon: "bot",
        get: (row) => row.agents,
        options: optionsOf(rows.flatMap((row) => row.agents)),
      },
      app: {
        type: "select",
        label: "Apps",
        icon: "app",
        get: (row) => row.apps,
        options: optionsOf(rows.flatMap((row) => row.apps)),
        tag: (app) => (
          <>
            <AppLogo name={app} />
            <span className="nm">{app}</span>
          </>
        ),
      },
      by: {
        type: "select",
        label: "Started by",
        icon: "user",
        get: (row) => [row.startedBy],
        options: optionsOf(rows.map((row) => row.startedBy)),
      },
    }),
    [report, rows],
  );

  const showCode = (code: number) => {
    setPicked(({ pick }) => ({ code: String(code), pick: pick + 1 }));
    tableRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  return (
    <>
      <IncidentsReport report={report} range={range} onCode={showCode} />
      <div ref={tableRef}>
        <DataGrid
          key={picked.pick}
          storageKey="adna.incidents.view"
          noun={["incident", "incidents"]}
          title="All incidents"
          rows={rows}
          total={report.total}
          getRowId={(row) => row.id}
          columns={columns}
          props={props}
          sorts={sorts}
          defaultSort={{ key: "time", direction: 1 }}
          groups={groups}
          initialFilters={picked.code ? { code: [picked.code] } : undefined}
          searchText={(row) =>
            [
              row.intentId,
              row.prompt,
              ...row.agents,
              ...row.apps,
              row.startedBy,
              row.code,
              row.error.name,
              checkOrOther(row.error.check).label,
            ].join(" ")
          }
          searchLabel="Search prompts, agents, apps, codes"
          onRowOpen={(row) => openIntent(row.intentId)}
          emptyText="No incidents in this period"
        />
      </div>
    </>
  );
}

function IncidentsReport({
  report,
  range,
  onCode,
}: {
  report: IncidentReport;
  range: RangeKey;
  onCode: (code: number) => void;
}) {
  const { total, codes } = report;
  const byCheck = checkKeys.map((check) => ({
    check,
    count: codes.reduce((sum, code) => sum + (code.check === check ? code.count : 0), 0),
  }));
  const lead = byCheck.reduce((most, item) => (item.count > most.count ? item : most));
  const top = codes.filter((code) => code.count > 0).slice(0, 5);
  const most = top[0]?.count ?? 1;

  return (
    <Report label="Incidents report">
      <ReportCard
        label="Incidents"
        value={formatNumber(total)}
        unit={`in ${percentOf(report.intentsWithIncident, report.intents).toFixed(1)}% of intents`}
        trend={
          <Trend
            current={total}
            previous={report.previousTotal}
            period={rangeLabels[range].previous}
          />
        }
      >
        {(["C", "H"] as const).map((risk) => (
          <ReportFact key={risk}>
            <RiskSquare risk={risk} />
            <b>{formatNumber(report.bySeverity[risk])}</b>
            {risks[risk].toLowerCase()}
          </ReportFact>
        ))}
      </ReportCard>
      <ReportCard
        label="Agents with incidents"
        value={formatNumber(report.agentsWithIncidents)}
        unit={
          report.agentsThatRan === null
            ? ""
            : `of ${formatCount(report.agentsThatRan, "agent")} that ran`
        }
      >
        <ReportFact>
          The top 5 have <b>{percent(report.topAgentsIncidents, total)}</b> of all incidents
        </ReportFact>
      </ReportCard>
      <ReportCard
        label="Raised most by"
        value={lead.count ? checks[lead.check].label : "—"}
        unit={`${percent(lead.count, total)} of incidents`}
      >
        {byCheck
          .filter(({ check }) => check !== lead.check)
          .map(({ check, count }) => (
            <ReportFact key={check}>
              <CheckSwatch check={check} />
              {checks[check].label}
              <b>{percent(count, total)}</b>
            </ReportFact>
          ))}
      </ReportCard>
      <section className="fr-c fr-top">
        <div className="fs-h">
          <b>
            Top 5 incident codes<span>{rangeLabels[range].current}</span>
          </b>
          <div className="fr-k">
            {checkKeys.map((check) => (
              <span key={check}>
                <CheckSwatch check={check} />
                {checks[check].label}
              </span>
            ))}
          </div>
        </div>
        {top.length ? (
          <div className="tb-l">
            {top.map((error) => (
              <button
                key={error.code}
                type="button"
                className="tb-r"
                title={`${error.code} ${error.name}: ${formatNumber(error.count)} incidents · ${percent(error.count, total)} of all · ${checkOrOther(error.check).label}`}
                onClick={() => onCode(error.code)}
              >
                <span className="icd-cn">
                  <CodeBadge severity={error.level}>{error.code}</CodeBadge>
                  <b>{error.name}</b>
                </span>
                <span className="tb-b">
                  <span className="tb-s" style={{ "--w": (error.count / most).toFixed(4) }}>
                    <i style={{ flex: 1, background: checkOrOther(error.check).color }} />
                  </span>
                  <span>{formatNumber(error.count)}</span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="fr-a">No incidents in this period.</p>
        )}
      </section>
    </Report>
  );
}
