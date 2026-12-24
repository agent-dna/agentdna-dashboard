"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

import { countRestrictions } from "@/app/(app)/approvals/_lib/policy";
import { formatDayYear, formatDaysAgo, shareOut } from "@/components/agents/agent-model";
import { IncidentTotals } from "@/components/agents/incident-totals";
import { IncidentsByTarget } from "@/components/agents/incidents-by-app";
import { TopErrors } from "@/components/agents/top-errors";
import { ProfileFact, ProfileHeader } from "@/components/report/profile-header";
import { RiskSquare } from "@/components/report/report-card";
import { SplitFact } from "@/components/report/split-fact";
import { AppLogo } from "@/components/ui/app-logo";
import { CopyButton } from "@/components/ui/copy-button";
import { riskRank, risks } from "@/config/checks";
import type { AgentDetail } from "@/lib/api/agents";
import { formatCount, formatMinutesAgo, formatNumber, shortenId } from "@/lib/format";
import { agentRangeLabels } from "@/lib/ranges";
import { intentHref, type AgentRangeKey, presetRange, toolHref } from "@/lib/routes";

import { ActivityTrend } from "./activity-trend";

/** Everything above the tables: facts, totals, the trend, and incidents by what the agent called. */
export function ProfileLayout({
  detail,
  range,
  now,
  actions,
  onPolicy,
  onIncidents,
  onTargetIncidents,
  children,
}: {
  detail: AgentDetail;
  range: AgentRangeKey;
  now: number;
  /** The page's button: Revoke or Restore. */
  actions: ReactNode;
  onPolicy: () => void;
  onIncidents: () => void;
  onTargetIncidents: (target: string) => void;
  /** The tables. */
  children: ReactNode;
}) {
  const { agent } = detail;
  const restrictions = countRestrictions(agent.policy);

  return (
    <div className="ag-page ag-d2 fp">
      <ProfileHeader
        tile={{ icon: "agentsBot" }}
        name={agent.name}
        badges={agent.isRevoked ? <span className="tag">Revoked</span> : null}
        tone={agent.isRevoked ? "rejected" : undefined}
        subtitle={agent.owner ? `Deployed by ${agent.owner}` : "Nobody is recorded as its owner"}
        actions={actions}
        summary={`${formatCount(agent.totalInteractions, "interaction")} since it was created, ${formatNumber(agent.totalIncidents)} with an incident.`}
      >
        <ProfileFact
          icon="clock"
          label="Created"
          value={formatDaysAgo(agent.createdAt, now)}
          detail={formatDayYear(agent.createdAt)}
        />
        <ProfileFact
          icon="policy"
          label="Policy"
          value={
            agent.policy || detail.canManage ? (
              <button type="button" className="link" onClick={onPolicy}>
                {agent.policy ? "View policy" : "Upload policy"}
              </button>
            ) : (
              "None"
            )
          }
          detail={
            restrictions
              ? formatCount(restrictions, "restriction")
              : agent.policy
                ? "Nothing is listed as forbidden"
                : "Nothing restricts it"
          }
        />
        <ProfileFact
          icon="agentsBot"
          label="Agent ID"
          value={
            <>
              <span className="mono fa-el" title={agent.id}>
                {shortenId(agent.id)}
              </span>
              <CopyButton value={agent.id} what="Agent ID" />
            </>
          }
        />
        <CallsByApp apps={agent.apps} />
      </ProfileHeader>

      <div className="fp-col">
        <IncidentTotals detail={detail} range={range} onShowIncidents={onIncidents} />
        <ActivityTrend detail={detail} range={range} />
        <section className="ag-box">
          <IncidentsByTarget rows={detail.incidentsByTarget} onTarget={onTargetIncidents} />
        </section>
      </div>

      <aside className="ag-side">
        <TopErrors errors={detail.errors} range={range} />
        <AppsAtTheSide apps={agent.apps} range={range} />
        <MostSerious incidents={detail.incidents} />
      </aside>

      {children}
    </div>
  );
}

/** Fact with the share of each app: three apps, the rest as Other. */
function CallsByApp({ apps }: { apps: AgentDetail["agent"]["apps"] }) {
  const others = apps.slice(3);
  const rest = others.reduce((sum, { calls }) => sum + calls, 0);
  const parts = [
    ...apps.slice(0, 3).map(({ id, name, calls }) => ({
      id,
      name,
      calls,
      label: (
        <>
          <AppLogo name={name} size={16} />
          <span className="sr-only">{name}</span>
        </>
      ) as ReactNode,
    })),
    ...(rest ? [{ id: "other", name: "Other apps", calls: rest, label: "Other" }] : []),
  ];
  const percents = shareOut(
    parts.map(({ calls }) => calls),
    100,
  );
  return (
    <SplitFact
      icon="app"
      label="App calls"
      none="None in this period"
      parts={parts.map(({ id, name, calls, label }, index) => ({
        id,
        label,
        value: calls,
        share: `${percents[index]}%`,
        tip: `${name}: ${formatCount(calls, "call")}`,
      }))}
    />
  );
}

function AppsAtTheSide({
  apps,
  range,
}: {
  apps: AgentDetail["agent"]["apps"];
  range: AgentRangeKey;
}) {
  return (
    <section className="ag-box">
      <div className="bh">
        <b>Apps it called</b>
        <span className="faint">{agentRangeLabels[range].current.replace("in the ", "")}</span>
      </div>
      {apps.length ? (
        <div className="fp-acc">
          {apps.map(({ id, name, calls }) => (
            <div key={id} className="ap">
              <AppLogo name={name} size={16} />
              <p>
                <Link href={toolHref(id, presetRange(range))}>
                  <b>{name}</b>
                </Link>
                <span>{formatCount(calls, "call")}</span>
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className="pad faint">It called no apps in this period.</p>
      )}
    </section>
  );
}

function MostSerious({ incidents }: { incidents: AgentDetail["incidents"] }) {
  const worst = incidents
    .toSorted((a, b) => riskRank(a.severity) - riskRank(b.severity) || a.minutesAgo - b.minutesAgo)
    .slice(0, 6);
  return (
    <section className="ag-box">
      <div className="bh">
        <b>Most serious recently</b>
      </div>
      {worst.length ? (
        <div className="fp-ws">
          {worst.map((incident) => (
            <MostSeriousLink key={incident.id} incident={incident} />
          ))}
        </div>
      ) : (
        <p className="pad faint">No incidents in this period.</p>
      )}
    </section>
  );
}

function MostSeriousLink({ incident }: { incident: AgentDetail["incidents"][number] }) {
  const { intentId, title, severity, target, minutesAgo } = incident;
  const router = useRouter();
  // The design's stylesheet only knows buttons here.
  return (
    <button type="button" onClick={() => router.push(intentHref(intentId))}>
      <span className="ct">
        <b title={title}>{title}</b>
        <em>
          <RiskSquare risk={severity} />
          {risks[severity]} · {target}
        </em>
      </span>
      <i>{formatMinutesAgo(minutesAgo)}</i>
    </button>
  );
}
