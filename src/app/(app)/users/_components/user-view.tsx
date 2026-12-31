"use client";

import { type ReactNode, Suspense, use, useState } from "react";

import { useOverlays } from "@/components/overlays/overlay-context";
import { useSave } from "@/components/overlays/use-save";
import { AppLogo, shortAppName } from "@/components/ui/app-logo";
import { SplitFact, type SplitPart } from "@/components/report/split-fact";
import { Badge } from "@/components/ix/badge";
import { Tabs } from "@/components/ix/tabs";
import { ProfileFact, ProfileHeader } from "@/components/report/profile-header";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { setUserActive } from "@/lib/api/actions";
import type { Combos } from "@/lib/api/combos";
import type { ApiResult } from "@/lib/api/types";
import type { UserDetail, UserIntent } from "@/lib/api/users";
import { formatCount, formatMinutesAgo, formatNumber } from "@/lib/format";
import { periodId } from "@/lib/ranges";
import type { Period } from "@/lib/routes";

import { formatDay, shareText, TOP_APPS } from "../_lib";
import { CombosCard, CombosLoading } from "./combos-card";
import { IncidentTrend } from "./incident-trend";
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

export function UserView({
  detail,
  range,
  combos,
}: {
  detail: UserDetail;
  range: Period;
  combos: Promise<ApiResult<Combos>>;
}) {
  const [tab, setTab] = useState<TabKey>("intents");
  const { user } = detail;

  // Without a new key, picking another period would wait for its intents before anything changes.
  const intentsKey = periodId(range);

  const counts: Record<TabKey, ReactNode> = {
    intents: (
      <Suspense key={intentsKey} fallback="…">
        <IntentCount intents={detail.intents} />
      </Suspense>
    ),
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
      <UserHeader detail={detail} />

      {user.intents ? (
        <div className="usr-two max-lg:!grid-cols-1">
          <IncidentTrend detail={detail} range={range} />
          <Suspense fallback={<CombosLoading range={range} />}>
            <CombosCard range={range} combos={combos} />
          </Suspense>
        </div>
      ) : null}

      <section className="ix-card ag-tabs">
        <Tabs
          label="User details"
          tabs={tabs}
          value={tab}
          onValueChange={setTab}
          panelId={TAB_PANEL}
        />
        <div id={TAB_PANEL} role="tabpanel" aria-label={tabLabels[tab]}>
          {tab === "intents" ? (
            <Suspense
              key={intentsKey}
              fallback={
                <p className="usr-none p-6 text-center" role="status">
                  Loading intents…
                </p>
              }
            >
              <LoadedIntents intents={detail.intents} />
            </Suspense>
          ) : tab === "incidents" ? (
            <UserIncidentsTable incidents={detail.incidents} />
          ) : tab === "agents" ? (
            <UserAgentsTable agents={detail.agents} range={range} />
          ) : tab === "credentials" ? (
            <UserCredentialsTable credentials={detail.credentials} canManage={detail.canManage} />
          ) : (
            <UserAppsTable apps={detail.apps} intents={user.intents} range={range} />
          )}
        </div>
      </section>
    </>
  );
}

type IntentsProps = { intents: Promise<UserIntent[]> };

const IntentCount = ({ intents }: IntentsProps) => formatNumber(use(intents).length);
const LoadedIntents = ({ intents }: IntentsProps) => <UserIntentsTable intents={use(intents)} />;

const access = {
  allowed: { value: "Allowed", detail: "Can use agents" },
  revoked: { value: "Revoked", detail: "Can’t use agents" },
  unknown: { value: "Unknown", detail: "The admin server didn’t answer" },
};

function UserHeader({ detail }: { detail: UserDetail }) {
  const { user, isAllowed, canManage, deployedAgents, apps } = detail;
  const { confirm } = useOverlays();
  const [save, isSaving] = useSave();
  const [didIndex, setDidIndex] = useState(0);
  const did = user.dids[didIndex];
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
