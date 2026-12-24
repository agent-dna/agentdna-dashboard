import { RiskSquare } from "@/components/report/report-card";
import { Icon } from "@/components/ui/icon";
import { riskKeys, risks } from "@/config/checks";
import type { UserDetail } from "@/lib/api/users";
import { formatCount, formatNumber, percentOf } from "@/lib/format";

/** Agents shown before "more agents with incidents". */
export const TOP_AGENTS = 3;

export type AgentIncidentsProps = {
  /** The agents that caused incidents, most first. */
  agents: UserDetail["agents"];
  total: number;
  onAgent: (id: string) => void;
  onShowAll: () => void;
};

/** Which of the user's agents caused their incidents. */
export function AgentIncidents({ agents, total, onAgent, onShowAll }: AgentIncidentsProps) {
  const top = agents.slice(0, TOP_AGENTS);
  const [first] = top;
  const more = agents.length - top.length;

  return (
    <section className="ag-box fp-c usr-a">
      <div className="fp-l">
        <div className="fp-h">
          <div>
            <b>Incidents by agent</b>
            <span>
              {!first
                ? "No incidents in this period."
                : top.length === 1
                  ? `All of them happened in ${first.name}.`
                  : top[1]?.incidents === first.incidents
                    ? `${formatNumber(total)} in ${formatNumber(agents.length)} agents.`
                    : `${first.name} has the most: ${Math.round(percentOf(first.incidents, total))}% of ${formatNumber(total)}.`}
            </span>
          </div>
          {first ? (
            <em className="fr-k">
              {riskKeys.map((risk) => (
                <span key={risk}>
                  <RiskSquare risk={risk} />
                  {risks[risk]}
                </span>
              ))}
            </em>
          ) : null}
        </div>
        {first ? (
          <div className="fp-ia wide">
            <p>
              <span>Agent</span>
              <span />
              <span>Incidents</span>
              {riskKeys.map((risk) => (
                <span key={risk}>{risks[risk]}</span>
              ))}
            </p>
            {top.map((agent) => (
              <button
                key={agent.id}
                type="button"
                title={`${agent.name}: ${riskKeys.map((risk) => `${formatNumber(agent.bySeverity[risk])} ${risks[risk].toLowerCase()}`).join(" · ")}`}
                onClick={() => onAgent(agent.id)}
              >
                <span className="nm">
                  <Icon name="agentsBot" />
                  <span className="fa-el">{agent.name}</span>
                </span>
                <i
                  style={{
                    width: `${Math.max(1, percentOf(agent.incidents, first.incidents)).toFixed(1)}%`,
                  }}
                >
                  {riskKeys.map((risk) =>
                    agent.bySeverity[risk] ? (
                      <s key={risk} className={risk} style={{ flex: agent.bySeverity[risk] }} />
                    ) : null,
                  )}
                </i>
                <b>{formatNumber(agent.incidents)}</b>
                {riskKeys.map((risk) => (
                  <b key={risk}>{formatNumber(agent.bySeverity[risk])}</b>
                ))}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {more > 0 ? (
        <button type="button" className="usr-m" onClick={onShowAll}>
          {formatCount(more, "more agent")} with incidents
          <Icon name="chevR" />
        </button>
      ) : null}
    </section>
  );
}
