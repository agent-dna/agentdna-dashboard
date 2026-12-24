import { Icon } from "@/components/ui/icon";
import { riskKeys, risks } from "@/config/checks";
import type { UserDetail } from "@/lib/api/users";
import { formatNumber } from "@/lib/format";
import { rangeLabels } from "@/lib/ranges";
import type { RangeKey } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { shareText } from "../_lib";

const RING_TICKS = 18;

export type IncidentSummaryProps = {
  detail: UserDetail;
  range: RangeKey;
  onShowIncidents: () => void;
};

/** The user's incident rate against the average and the period before, then how serious the incidents are. */
export function IncidentSummary({ detail, range, onShowIncidents }: IncidentSummaryProps) {
  const { user, interactions, bySeverity, previousIncidentRate, averageIncidentRate } = detail;
  const rate = user.incidentRate;
  const serious = bySeverity.C + bySeverity.H;
  const share = (count: number) => (user.incidents ? `(${shareText(count, user.incidents)})` : "");
  const present = riskKeys.filter((risk) => bySeverity[risk] > 0);

  return (
    <section className="ag-box fp-sum" aria-label="Incident summary">
      <div className="sl">
        <button type="button" className="ti" onClick={onShowIncidents}>
          <span>Incidents</span> <b>{rangeLabels[range].current.replace("in the ", "")}</b>
          <Icon name="chevR" />
        </button>
        <p className="su">
          <b>{formatNumber(user.intents)}</b> Intents
          <i />
          <b>{formatNumber(interactions)}</b> Interactions
        </p>
        <div
          className={cn("rt", averageIncidentRate !== null && rate > averageIncidentRate && "hi")}
        >
          <div>
            <span title="Share of their intents that had an incident">Incident rate</span>
            <strong>
              <RateRing rate={rate} />
              {rate.toFixed(1)}%
            </strong>
            <RateChange
              rate={rate}
              previous={previousIncidentRate}
              period={rangeLabels[range].previous}
            />
          </div>
          {averageIncidentRate === null ? null : (
            <div>
              <span>Average of all users</span>
              <strong>{averageIncidentRate.toFixed(1)}%</strong>
              <em>
                <Comparison rate={rate} average={averageIncidentRate} />
              </em>
            </div>
          )}
        </div>
      </div>
      <div className="sr">
        <p className="bg">
          <b>{formatNumber(serious)}</b> {share(serious)}
        </p>
        <p className="su">Critical and high incidents</p>
        <div
          className="br"
          role="img"
          aria-label={riskKeys
            .map((risk) => `${risks[risk]} ${formatNumber(bySeverity[risk])}`)
            .join(", ")}
        >
          {present.map((risk) => (
            <s
              key={risk}
              className={risk}
              style={{ flexGrow: bySeverity[risk] }}
              title={`${risks[risk]}: ${formatNumber(bySeverity[risk])} incidents · ${shareText(bySeverity[risk], user.incidents)}`}
            />
          ))}
        </div>
        <ul>
          {riskKeys.map((risk) => (
            <li key={risk}>
              <s className={risk} />
              {risks[risk]}
              <b>{formatNumber(bySeverity[risk])}</b>
              {user.incidents ? <span>{share(bySeverity[risk])}</span> : null}
            </li>
          ))}
          <li>
            Total<b>{formatNumber(user.incidents)}</b>
          </li>
        </ul>
      </div>
    </section>
  );
}

function RateRing({ rate }: { rate: number }) {
  const filled = rate ? Math.max(1, Math.round((rate / 100) * RING_TICKS)) : 0;
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      {Array.from({ length: RING_TICKS }, (_, index) => (
        <path
          key={index}
          d="M16 2.5V7"
          transform={`rotate(${(index * 360) / RING_TICKS} 16 16)`}
          className={index < filled ? "on" : undefined}
        />
      ))}
    </svg>
  );
}

function RateChange({
  rate,
  previous,
  period,
}: {
  rate: number;
  previous: number;
  period: string;
}) {
  if (!rate) return <em>No incidents</em>;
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

function Comparison({ rate, average }: { rate: number; average: number }) {
  if (!rate || !average) return null;
  const times = rate / average;
  if (times >= 1.05)
    return (
      <>
        This user is <b>{times >= 10 ? Math.round(times) : times.toFixed(1)}×</b> that
      </>
    );
  if (times > 0.95) return "This user is the same";
  return (
    <>
      This user is <b>lower</b>
    </>
  );
}
