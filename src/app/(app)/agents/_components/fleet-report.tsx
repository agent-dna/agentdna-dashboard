import { formatMove } from "@/components/agents/agent-model";
import { RankedBars } from "@/components/report/ranked-bars";
import {
  CheckSwatch,
  Report,
  ReportCard,
  ReportFact,
  RiskSquare,
} from "@/components/report/report-card";
import { checkKeys, checkOrOther, checks, risks } from "@/config/checks";
import type { AgentList, FleetReport as FleetReportData } from "@/lib/api/agents";
import { formatCount, formatNumber, percentOf } from "@/lib/format";
import { periodLabels } from "@/lib/ranges";
import { agentHref, type Period } from "@/lib/routes";

/** Top of the Agents page: three numbers, and the agents with the most incidents. */
export function FleetReport({
  data: { agents, report },
  range,
}: {
  data: AgentList;
  range: Period;
}) {
  const { previous, incidents, bySeverity } = report;
  const { current, previous: period } = periodLabels(range);
  const ran = agents.filter((agent) => agent.ran).length;
  const critical = bySeverity.C;
  const criticalAgents = agents.filter((agent) => agent.bySeverity.C > 0).length;

  return (
    <Report label="Fleet report">
      <ReportCard
        label="Agents"
        value={formatNumber(agents.length)}
        unit={agents.length === 1 ? "agent" : "agents"}
        trend={
          period === null ? null : (
            <em>
              {formatMove(agents.length - previous.agents)} <i>vs {period}</i>
            </em>
          )
        }
      >
        <ReportFact>
          <b>{formatNumber(ran)}</b>ran {current}
        </ReportFact>
        <ReportFact>
          <b>{formatNumber(agents.length - ran)}</b>didn’t
        </ReportFact>
      </ReportCard>
      <ReportCard
        label="Incidents"
        value={formatNumber(incidents)}
        unit={current}
        trend={<IncidentMove now={incidents} before={previous.incidents} period={period} />}
      >
        {(["C", "H"] as const).map((risk) => (
          <ReportFact key={risk}>
            <RiskSquare risk={risk} />
            <b>{formatNumber(bySeverity[risk])}</b>
            {risks[risk].toLowerCase()}
          </ReportFact>
        ))}
      </ReportCard>
      <ReportCard
        label="Critical incidents"
        value={formatNumber(critical)}
        unit={current}
        trend={<IncidentMove now={critical} before={previous.criticalIncidents} period={period} />}
      >
        <ReportFact>
          <b>{percentOf(critical, incidents).toFixed(0)}%</b>of {formatCount(incidents, "incident")}
        </ReportFact>
        <ReportFact>
          in <b>{formatNumber(criticalAgents)}</b>
          {criticalAgents === 1 ? "agent" : "agents"}
        </ReportFact>
      </ReportCard>
      <TopAgents agents={report.topAgents} range={range} />
    </Report>
  );
}

/** In percent, or as a number when there were none before. A rise in incidents is bad, a fall is good. */
function IncidentMove({
  now,
  before,
  period,
}: {
  now: number;
  before: number;
  /** `null` for all time: there is nothing to compare with. */
  period: string | null;
}) {
  if (period === null) return null;
  return (
    <em className={now > before ? "red" : now < before ? "acc-ok" : undefined}>
      {formatMove(before ? Math.round((now / before - 1) * 100) : now, before ? "%" : "")}{" "}
      <i>vs {period}</i>
    </em>
  );
}

function TopAgents({ agents, range }: { agents: FleetReportData["topAgents"]; range: Period }) {
  const other = checkOrOther(null);
  return (
    <section className="fr-c fr-top">
      <div className="fs-h">
        <b>
          Top 5 agents by incidents<span>{periodLabels(range).current}</span>
        </b>
        <div className="fr-k">
          {checkKeys.map((check) => (
            <span key={check}>
              <CheckSwatch check={check} />
              {checks[check].label}
            </span>
          ))}
          <span title="Incidents that aren’t from one of the checks">
            <CheckSwatch check={null} />
            {other.label}
          </span>
        </div>
      </div>
      {agents.length ? (
        <RankedBars
          unit="Incidents"
          bars={agents.map(({ id, name, incidents, byCheck }) => {
            const fromChecks = checkKeys.reduce((sum, check) => sum + byCheck[check], 0);
            return {
              id,
              title: name,
              parts: [
                ...checkKeys.map((check) => ({ ...checks[check], count: byCheck[check] })),
                { ...other, count: incidents - fromChecks },
              ].filter(({ count }) => count > 0),
              action: agentHref(id, { range }),
            };
          })}
        />
      ) : (
        <p className="fr-a">No agent had an incident in this period.</p>
      )}
    </section>
  );
}
