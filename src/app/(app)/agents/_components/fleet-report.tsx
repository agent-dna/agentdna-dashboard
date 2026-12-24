import Link from "next/link";
import type { ReactNode } from "react";

import { formatMove, shareOut } from "@/components/agents/agent-model";
import { CheckSwatch, Report, ReportFact, RiskSquare } from "@/components/report/report-card";
import { checkKeys, checks, riskKeys, risks } from "@/config/checks";
import type { AgentList, FleetReport as FleetReportData } from "@/lib/api/agents";
import { formatCount, formatNumber, percentOf } from "@/lib/format";
import { rangeLabels } from "@/lib/ranges";
import { agentHref, type RangeKey } from "@/lib/routes";
import { cn } from "@/lib/utils";

/** Ticks in the bars that split a number. */
const TICKS = 60;

/** Top of the Agents page: three numbers with a small graph, and the agents with the most incidents. */
export function FleetReport({
  data: { agents, report },
  range,
}: {
  data: AgentList;
  range: RangeKey;
}) {
  const { previous, incidents, bySeverity, criticalPerSlot } = report;
  const { current, previous: period } = rangeLabels[range];
  const ran = agents.filter((agent) => agent.ran).length;
  const critical = bySeverity.C;
  const criticalAgents = agents.filter((agent) => agent.bySeverity.C > 0).length;
  const move = (now: number, before: number) =>
    formatMove(before ? Math.round((now / before - 1) * 100) : now, before ? "%" : "");

  return (
    <Report label="Fleet report">
      <FleetCard
        label="Agents"
        value={agents.length}
        unit={agents.length === 1 ? "agent" : "agents"}
        change={formatMove(agents.length - previous.agents)}
        period={period}
        graph={
          <SplitTicks
            unit="agents"
            parts={[
              { label: "Ran", count: ran, color: "#4f5bd5" },
              { label: "Didn’t run", count: agents.length - ran, color: "#d5d6dc" },
            ]}
          />
        }
      >
        <ReportFact>
          <b>{formatNumber(ran)}</b>ran {current}
        </ReportFact>
        <ReportFact>
          <b>{formatNumber(agents.length - ran)}</b>didn’t
        </ReportFact>
      </FleetCard>
      <FleetCard
        label="Incidents"
        value={incidents}
        unit={current}
        change={move(incidents, previous.incidents)}
        isBad={incidents > previous.incidents}
        period={period}
        graph={
          <SplitTicks
            unit="incidents"
            parts={riskKeys.map((risk) => ({
              label: risks[risk],
              count: bySeverity[risk],
              color: `var(--risk-${risk.toLowerCase()})`,
            }))}
          />
        }
        factsClassName="fk-k"
      >
        {riskKeys.map((risk) => (
          <ReportFact key={risk}>
            <RiskSquare risk={risk} />
            <b>{formatNumber(bySeverity[risk])}</b>
            {risks[risk]}
          </ReportFact>
        ))}
      </FleetCard>
      <FleetCard
        label="Critical incidents"
        value={critical}
        unit={current}
        change={move(critical, previous.criticalIncidents)}
        isBad={critical > previous.criticalIncidents}
        period={period}
        graph={<ColumnGraph slots={criticalPerSlot} />}
      >
        <ReportFact>
          <b>{percentOf(critical, incidents).toFixed(0)}%</b>of {formatCount(incidents, "incident")}
        </ReportFact>
        <ReportFact>
          in <b>{formatNumber(criticalAgents)}</b>
          {criticalAgents === 1 ? "agent" : "agents"}
        </ReportFact>
      </FleetCard>
      <TopAgents agents={report.topAgents} range={range} />
    </Report>
  );
}

function FleetCard({
  label,
  value,
  unit,
  change,
  isBad = false,
  period,
  graph,
  factsClassName,
  children,
}: {
  label: string;
  value: number;
  unit: string;
  change: string;
  isBad?: boolean;
  period: string;
  graph: ReactNode;
  factsClassName?: string;
  children: ReactNode;
}) {
  return (
    <section className="fr-m">
      <p>
        <span>{label}</span>
        <em className={isBad ? "red" : undefined}>
          {change} <i>vs {period}</i>
        </em>
      </p>
      <div>
        <b>{formatNumber(value)}</b>
        <span>{unit}</span>
      </div>
      {graph}
      <p className={cn("sb", factsClassName)}>{children}</p>
    </section>
  );
}

/** Critical incidents per hour or day. */
function ColumnGraph({ slots }: { slots: FleetReportData["criticalPerSlot"] }) {
  const highest = Math.max(1, ...slots.map(({ count }) => count));
  return (
    <div
      className="fk-g"
      style={{ "--n": slots.length }}
      role="img"
      aria-label={`Critical incidents per ${slots.length === 24 ? "hour" : "day"}, at most ${formatNumber(highest)}`}
    >
      {slots.map(({ label, count }) => (
        <span key={label} title={`${label}: ${formatCount(count, "critical incident")}`}>
          <i
            style={{
              height: `${Math.max(6, (count / highest) * 100).toFixed(1)}%`,
              background: count ? "var(--risk-c)" : "#d5d6dc",
            }}
          />
        </span>
      ))}
    </div>
  );
}

function SplitTicks({
  unit,
  parts,
}: {
  unit: string;
  parts: readonly { label: string; count: number; color: string }[];
}) {
  const ticks = shareOut(
    parts.map(({ count }) => count),
    TICKS,
    true,
  );
  const isEmpty = parts.every(({ count }) => count === 0);
  return (
    <div
      className="fk-s"
      style={{ "--n": TICKS }}
      role="img"
      aria-label={parts.map(({ label, count }) => `${label} ${formatNumber(count)}`).join(", ")}
    >
      {isEmpty ? (
        <span style={{ gridColumn: `span ${TICKS}`, "--c": "#ededf0" }}>
          {Array.from({ length: TICKS }, (_, tick) => (
            <i key={tick} />
          ))}
        </span>
      ) : (
        parts.map(({ label, count, color }, index) =>
          ticks[index] ? (
            <span
              key={label}
              style={{ gridColumn: `span ${ticks[index]}`, "--c": color }}
              title={`${label}: ${formatNumber(count)} ${unit}`}
            >
              {Array.from({ length: ticks[index] }, (_, tick) => (
                <i key={tick} />
              ))}
            </span>
          ) : null,
        )
      )}
    </div>
  );
}

function TopAgents({ agents, range }: { agents: FleetReportData["topAgents"]; range: RangeKey }) {
  const most = agents[0]?.incidents ?? 1;
  return (
    <section className="fr-c fr-top">
      <div className="fs-h">
        <b>
          Top 5 agents by incidents<span>{rangeLabels[range].current}</span>
        </b>
        <div className="fr-k">
          {checkKeys.map((check) => (
            <span key={check}>
              <CheckSwatch check={check} />
              {checks[check].label}
            </span>
          ))}
          <span title="Errors that aren’t from one of the checks">
            <s className="tb-sw" style={{ background: "#b3b8c2" }} />
            Other
          </span>
        </div>
      </div>
      {agents.length ? (
        <div className="tb-l">
          {agents.map(({ id, name, incidents, byCheck }) => {
            const parts = checkKeys.filter((check) => byCheck[check] > 0);
            const other = incidents - parts.reduce((sum, check) => sum + byCheck[check], 0);
            const split = [
              ...parts.map((check) => `${checks[check].label} ${formatNumber(byCheck[check])}`),
              ...(other ? [`Other ${formatNumber(other)}`] : []),
            ];
            return (
              <Link
                key={id}
                href={agentHref(id, { range })}
                className="tb-r"
                title={`${name}: ${[formatCount(incidents, "incident"), ...split].join(" · ")}`}
              >
                <b>{name}</b>
                <span className="tb-b">
                  <span className="tb-s" style={{ "--w": (incidents / most).toFixed(4) }}>
                    {parts.map((check) => (
                      <i
                        key={check}
                        style={{ flex: byCheck[check], background: checks[check].color }}
                      />
                    ))}
                    {other ? <i style={{ flex: other, background: "#b3b8c2" }} /> : null}
                  </span>
                  <span>{formatNumber(incidents)}</span>
                </span>
              </Link>
            );
          })}
        </div>
      ) : (
        <p className="fr-a">No agent had an incident in this period.</p>
      )}
    </section>
  );
}
