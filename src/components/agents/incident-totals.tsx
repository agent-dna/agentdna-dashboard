import { Icon } from "@/components/ui/icon";
import { riskKeys, risks } from "@/config/checks";
import type { AgentDetail } from "@/lib/api/agents";
import { formatNumber, percentOf } from "@/lib/format";
import { agentRangeLabels } from "@/lib/ranges";
import type { AgentRangeKey } from "@/lib/routes";

const RING_TICKS = 18;

export type IncidentTotalsProps = {
  detail: AgentDetail;
  range: AgentRangeKey;
  onShowIncidents: () => void;
};

/** Card with the share of its intents where it caused an incident, and how serious the incidents are. */
export function IncidentTotals({ detail, range, onShowIncidents }: IncidentTotalsProps) {
  const { agent, intentCounts, previousIntentCounts } = detail;
  const { incidents, bySeverity } = agent;
  const { current, previous } = agentRangeLabels[range];
  const serious = bySeverity.C + bySeverity.H;
  const rate = percentOf(intentCounts.withIncident, intentCounts.all);
  const ringOn = rate ? Math.max(1, Math.round((rate / 100) * RING_TICKS)) : 0;
  const share = (count: number) => {
    const percent = percentOf(count, incidents);
    return percent > 0 && percent < 1 ? "<1%" : `${Math.round(percent)}%`;
  };

  return (
    <section className="ag-box fp-sum">
      <div className="sl">
        <button type="button" className="ti" onClick={onShowIncidents}>
          <span>Incidents</span> <b>{current.replace("in the ", "")}</b>
          <Icon name="chevR" />
        </button>
        <p className="su">
          <b>{formatNumber(intentCounts.all)}</b> {intentCounts.all === 1 ? "Intent" : "Intents"}
          <i />
          <b>{formatNumber(agent.calls)}</b> {agent.calls === 1 ? "App call" : "App calls"}
        </p>
        <div className="rt">
          <div>
            <span>Intents with an incident</span>
            <strong>
              <svg viewBox="0 0 32 32" aria-hidden="true">
                {Array.from({ length: RING_TICKS }, (_, index) => (
                  <path
                    key={index}
                    d="M16 2.5V7"
                    transform={`rotate(${(index * 360) / RING_TICKS} 16 16)`}
                    className={index < ringOn ? "on" : undefined}
                  />
                ))}
              </svg>
              {rate.toFixed(1)}%
            </strong>
            {previousIntentCounts && previous ? (
              <RateMove
                rate={rate}
                previous={percentOf(previousIntentCounts.withIncident, previousIntentCounts.all)}
                period={previous}
              />
            ) : (
              <em>
                {formatNumber(intentCounts.withIncident)} of {formatNumber(intentCounts.all)}
              </em>
            )}
          </div>
          <div title="Share of all its interactions since it was created that had no incident.">
            <span>Score, all time</span>
            <strong>{Number(agent.score.toFixed(1))}%</strong>
            <em>
              {formatNumber(agent.totalIncidents)} of {formatNumber(agent.totalInteractions)}{" "}
              interactions had one
            </em>
          </div>
        </div>
      </div>
      <div className="sr">
        <p className="bg">
          <b>{formatNumber(serious)}</b> {incidents ? `(${share(serious)})` : null}
        </p>
        <p className="su">Critical and high incidents</p>
        <div
          className="br"
          role="img"
          aria-label={riskKeys
            .map((risk) => `${risks[risk]} ${formatNumber(bySeverity[risk])}`)
            .join(", ")}
        >
          {riskKeys.map((risk) =>
            bySeverity[risk] ? (
              <s
                key={risk}
                className={risk}
                style={{ flexGrow: bySeverity[risk] }}
                title={`${risks[risk]}: ${formatNumber(bySeverity[risk])} incidents · ${share(bySeverity[risk])}`}
              />
            ) : null,
          )}
        </div>
        <ul>
          {riskKeys.map((risk) => (
            <li key={risk}>
              <s className={risk} />
              {risks[risk]}
              <b>{formatNumber(bySeverity[risk])}</b>
              {incidents ? <span>({share(bySeverity[risk])})</span> : null}
            </li>
          ))}
          <li>
            Total<b>{formatNumber(incidents)}</b>
          </li>
        </ul>
      </div>
    </section>
  );
}

function RateMove({ rate, previous, period }: { rate: number; previous: number; period: string }) {
  if (rate === 0) return <em>No incidents</em>;
  if (rate.toFixed(1) === previous.toFixed(1))
    return <em title={`Change: Same as the ${period}`}>no change</em>;

  const isUp = rate > previous;
  return (
    <em className={isUp ? "red" : undefined} title={`Change: Against the ${period}`}>
      <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
        <path d={isUp ? "M6 18 18 6M8 6h10v10" : "M6 6l12 12M18 8v10H8"} />
      </svg>
      {isUp ? "up" : "down"} from <b>{previous.toFixed(1)}%</b>
    </em>
  );
}
