import { RiskSquare } from "@/components/report/report-card";
import { AppLogo } from "@/components/ui/app-logo";
import { riskKeys, risks } from "@/config/checks";
import type { AgentDetail } from "@/lib/api/agents";
import { formatNumber, percentOf } from "@/lib/format";

/** The apps and agents it called when an incident happened, with the severity. A click shows those incidents. */
export function IncidentsByTarget({
  rows,
  onTarget,
}: {
  /** Most incidents first. */
  rows: AgentDetail["incidentsByTarget"];
  onTarget: (target: string) => void;
}) {
  const apps = rows.map((row) => ({
    ...row,
    count: riskKeys.reduce((sum, risk) => sum + row.bySeverity[risk], 0),
  }));
  const total = apps.reduce((sum, app) => sum + app.count, 0);
  const [top] = apps;

  let summary = "No incidents in this period.";
  if (top && total > 0)
    summary =
      apps.length === 1
        ? `All of them happened on calls to ${top.target}.`
        : top.count === apps[1]?.count
          ? `${formatNumber(total)} in total.`
          : `${top.target} has the most: ${Math.round(percentOf(top.count, total))}% of ${formatNumber(total)}.`;

  return (
    <div className="fp-l">
      <div className="fp-h">
        <div>
          <b>Incidents by what it called</b>
          <span>{summary}</span>
        </div>
        {total > 0 ? (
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
      {top && total > 0 ? (
        <div className="fp-ia">
          <p>
            <span>Called</span>
            <span />
            <span>Incidents</span>
            {riskKeys.map((risk) => (
              <span key={risk}>{risks[risk]}</span>
            ))}
          </p>
          {apps.map(({ target, count, bySeverity }) => {
            const split = riskKeys.map(
              (risk) => `${formatNumber(bySeverity[risk])} ${risks[risk].toLowerCase()}`,
            );
            return (
              <button
                key={target}
                type="button"
                title={`${target}: ${split.join(" · ")}`}
                aria-label={`${target}: ${formatNumber(count)} incidents, ${split.join(", ")}`}
                onClick={() => onTarget(target)}
              >
                <span className="nm">
                  <AppLogo name={target} size={16} />
                  <span className="fa-el">{target}</span>
                </span>
                <i style={{ width: `${Math.max(1, (count / top.count) * 100).toFixed(1)}%` }}>
                  {riskKeys.map((risk) =>
                    bySeverity[risk] ? (
                      <s key={risk} className={risk} style={{ flex: bySeverity[risk] }} />
                    ) : null,
                  )}
                </i>
                <b>{formatNumber(count)}</b>
                {riskKeys.map((risk) => (
                  <b key={risk}>{formatNumber(bySeverity[risk])}</b>
                ))}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
