"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { useOverlays } from "@/components/overlays/overlay-context";
import { useSave } from "@/components/overlays/use-save";
import { AppLogo, shortAppName } from "@/components/ui/app-logo";
import { SplitFact, type SplitPart } from "@/components/report/split-fact";
import { Badge } from "@/components/ix/badge";
import { Tabs } from "@/components/ix/tabs";
import { ProfileFact, ProfileHeader } from "@/components/report/profile-header";
import { RiskSquare } from "@/components/report/report-card";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { risks } from "@/config/checks";
import { setUserActive } from "@/lib/api/actions";
import type { UserDetail } from "@/lib/api/users";
import { formatCount, formatMinutesAgo, formatNumber } from "@/lib/format";
import { rangeLabels } from "@/lib/ranges";
import { intentHref, type RangeKey } from "@/lib/routes";

import { formatDay, shareText, TOP_APPS, userSummary } from "../_lib";
import { AgentIncidents, TOP_AGENTS } from "./agent-incidents";
import { IncidentSummary } from "./incident-summary";
import { TopErrors } from "./top-errors";
import {
  UserAgentsTable,
  UserAppsTable,
  UserCredentialsTable,
  UserIncidentsTable,
  UserIntentsTable,
} from "./user-tables";

type TabKey = "intents" | "incidents" | "agents" | "credentials" | "apps";

const tabLabels: Record<TabKey, string> = {
  intents: "Intents",
  incidents: "Incidents",
  agents: "Agents",
  credentials: "Credentials",
  apps: "Apps",
};
const TAB_PANEL = "user-details";

export function UserView({ detail, range }: { detail: UserDetail; range: RangeKey }) {
  const router = useRouter();
  const { user } = detail;
  const tabsRef = useRef<HTMLElement>(null);
  /** `agent` filters the incidents. `pick` restarts the table, even for the same agent. */
  const [view, setView] = useState<{ tab: TabKey; agent?: string; pick: number }>({
    tab: "intents",
    pick: 0,
  });

  const withIncidents = detail.agents
    .filter((agent) => agent.incidents > 0)
    .toSorted((a, b) => b.incidents - a.incidents);
  // As many as fit beside the agents.
  const seriousCount =
    withIncidents.length < TOP_AGENTS ? 1 : withIncidents.length > TOP_AGENTS ? 3 : 2;

  const show = (tab: TabKey, agent?: string) =>
    setView(({ pick }) => ({ tab, agent, pick: pick + 1 }));
  const showBelow = (tab: TabKey, agent?: string) => {
    show(tab, agent);
    tabsRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  const counts: Record<TabKey, number> = {
    intents: detail.intents.length,
    incidents: detail.incidents.length,
    agents: detail.agents.length,
    credentials: detail.credentials.length,
    apps: detail.apps.length,
  };
  const tabs = (["intents", "incidents", "agents", "credentials", "apps"] as const).map(
    (value) => ({ value, label: tabLabels[value], count: counts[value] }),
  );

  return (
    <>
      <UserHeader detail={detail} range={range} />

      {user.intents ? (
        <>
          <div className="fp-col">
            <IncidentSummary
              detail={detail}
              range={range}
              onShowIncidents={() => showBelow("incidents")}
            />
            <AgentIncidents
              agents={withIncidents}
              total={user.incidents}
              onAgent={(agent) => showBelow("incidents", agent)}
              onShowAll={() => showBelow("agents")}
            />
          </div>
          <aside className="ag-side" aria-label="Errors">
            <TopErrors
              errors={detail.errors}
              period={rangeLabels[range].current.replace("in the ", "")}
            />
            {detail.mostSerious.length ? (
              <section className="ag-box">
                <div className="bh">
                  <b>Most serious recently</b>
                </div>
                <div className="fp-ws">
                  {detail.mostSerious.slice(0, seriousCount).map((incident) => (
                    <button
                      key={incident.id}
                      type="button"
                      onClick={() => router.push(intentHref(incident.intentId))}
                    >
                      <span className="ct">
                        <b title={incident.prompt}>{incident.prompt}</b>
                        <em>
                          <RiskSquare risk={incident.severity} />
                          {risks[incident.severity]} · {incident.agent.name}
                        </em>
                      </span>
                      <i>{formatMinutesAgo(incident.minutesAgo)}</i>
                    </button>
                  ))}
                </div>
              </section>
            ) : null}
          </aside>
        </>
      ) : null}

      <section ref={tabsRef} className="ix-card ag-tabs">
        <Tabs
          label="User details"
          tabs={tabs}
          value={view.tab}
          onValueChange={(tab) => show(tab)}
          panelId={TAB_PANEL}
        />
        <div id={TAB_PANEL} role="tabpanel" aria-label={tabLabels[view.tab]}>
          {view.tab === "intents" ? (
            <UserIntentsTable intents={detail.intents} />
          ) : view.tab === "incidents" ? (
            <UserIncidentsTable key={view.pick} incidents={detail.incidents} agentId={view.agent} />
          ) : view.tab === "agents" ? (
            <UserAgentsTable agents={detail.agents} range={range} />
          ) : view.tab === "credentials" ? (
            <UserCredentialsTable credentials={detail.credentials} canManage={detail.canManage} />
          ) : (
            <UserAppsTable apps={detail.apps} intents={user.intents} range={range} />
          )}
        </div>
      </section>
    </>
  );
}

const access = {
  allowed: { value: "Allowed", detail: "Can use agents" },
  revoked: { value: "Revoked", detail: "Can’t use agents" },
  unknown: { value: "Unknown", detail: "The admin server didn’t answer" },
};

function UserHeader({ detail, range }: { detail: UserDetail; range: RangeKey }) {
  const { user, isAllowed, canManage, deployedAgents, apps, agents } = detail;
  const { confirm } = useOverlays();
  const [save, isSaving] = useSave();
  const [didIndex, setDidIndex] = useState(0);
  const did = user.dids[didIndex];
  const { current } = rangeLabels[range];
  const lastActive = user.lastActiveMinutesAgo;
  const isRevoked = isAllowed === false;
  const status = isAllowed === null ? access.unknown : isAllowed ? access.allowed : access.revoked;

  const revoke = async () => {
    const isSure = await confirm({
      title: `Revoke ${user.name}?`,
      body: "They can’t use agents until an admin restores them.",
      action: "Revoke user",
      destructive: true,
    });
    if (isSure)
      save(
        () => setUserActive(user.email, false),
        <>
          {user.name} revoked <span className="muted">· can’t use agents any more</span>
        </>,
        () => setUserActive(user.email, true),
      );
  };
  const restore = () =>
    save(() => setUserActive(user.email, true), `${user.name} can use agents again`);

  return (
    <ProfileHeader
      tile={{ letter: user.name.charAt(0).toUpperCase() }}
      name={user.name}
      tone={isRevoked ? "rejected" : undefined}
      badges={
        <>
          {user.isYou ? <span className="tag">You</span> : null}
          {isRevoked ? <Badge tone="blocked">Revoked</Badge> : null}
        </>
      }
      subtitle={
        <>
          {user.email}
          <CopyButton value={user.email} what="Email" />
        </>
      }
      actions={
        !canManage || user.isYou || isAllowed === null ? null : isRevoked ? (
          <Button icon="check" disabled={isSaving} onClick={restore}>
            Restore user
          </Button>
        ) : (
          <Button variant="danger" icon="ban" disabled={isSaving} onClick={revoke}>
            Revoke user
          </Button>
        )
      }
      summary={userSummary({
        isRevoked,
        intents: user.intents,
        hasBeenActive: lastActive !== null,
        agents,
        apps,
        period: current.replace("in the ", ""),
      })}
    >
      <ProfileFact
        icon="clock"
        label="Last active"
        value={lastActive === null ? "Never" : formatMinutesAgo(lastActive)}
        detail={`Joined ${formatDay(user.joinedAt)}`}
      />
      <ProfileFact icon="key" label="Access" value={status.value} detail={status.detail} />
      <ProfileFact
        icon="agentsBot"
        label="Agents"
        value={user.agents.length ? `Called ${formatNumber(user.agents.length)}` : "None called"}
        detail={`Deployed ${deployedAgents ? formatNumber(deployedAgents) : "none"}`}
      />
      <ProfileFact
        icon="hash"
        label="User ID"
        value={
          did ? (
            <>
              <span className="mono fa-el" title={did}>
                {did}
              </span>
              <CopyButton value={did} what="User ID" />
            </>
          ) : (
            "None yet"
          )
        }
        detail={
          user.dids.length > 1 ? (
            <button
              type="button"
              className="usr-id"
              title={`This user has ${user.dids.length} IDs`}
              onClick={() => setDidIndex((didIndex + 1) % user.dids.length)}
            >
              {didIndex + 1} of {user.dids.length} · show next
            </button>
          ) : null
        }
      />
      <SplitFact icon="app" label="Intents by app" none="No use" parts={appParts(apps)} />
    </ProfileHeader>
  );
}

/** The most used apps, then the others together. An intent counts once for each of its apps. */
function appParts(apps: UserDetail["apps"]): SplitPart[] {
  const total = apps.reduce((sum, app) => sum + app.intents, 0);
  const parts: SplitPart[] = apps.slice(0, TOP_APPS).map((app) => ({
    id: app.id,
    label: (
      <>
        <AppLogo name={shortAppName(app.name)} size={16} />
        <span className="sr-only">{app.name}</span>
      </>
    ),
    value: app.intents,
    share: shareText(app.intents, total),
    tip: `${app.name}: ${formatCount(app.intents, "intent")}`,
  }));
  const rest = apps.slice(TOP_APPS).reduce((sum, app) => sum + app.intents, 0);
  if (rest)
    parts.push({
      id: "other",
      label: "Other ",
      value: rest,
      share: shareText(rest, total),
      tip: `Other apps: ${formatCount(rest, "intent")}`,
    });
  return parts;
}
