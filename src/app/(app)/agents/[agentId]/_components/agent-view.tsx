"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { PolicyPanel } from "@/components/agents/policy-panel";
import { useOverlays } from "@/components/overlays/overlay-context";
import { useSave } from "@/components/overlays/use-save";
import { Button } from "@/components/ui/button";
import { setAgentRevoked } from "@/lib/api/actions";
import type { AgentDetail } from "@/lib/api/agents";
import { agentsHref, type AgentRangeKey, presetRange } from "@/lib/routes";

import { type AgentTab, AgentTabs } from "./agent-tabs";
import { ProfileLayout } from "./profile-layout";

/** One agent's page, with its tables and the policy panel. */
export function AgentView({
  detail,
  range,
  now,
}: {
  detail: AgentDetail;
  range: AgentRangeKey;
  now: number;
}) {
  const router = useRouter();
  const tabsRef = useRef<HTMLElement>(null);
  const [tab, setTab] = useState<AgentTab>("intents");
  /** What was called, picked in "Incidents by what it called". `pick` restarts the table. */
  const [target, setTarget] = useState<{ value?: string; pick: number }>({ pick: 0 });
  const [isPolicyOpen, setIsPolicyOpen] = useState(false);
  const { agent, canManage } = detail;

  const showIncidents = (value?: string) => {
    setTab("incidents");
    if (value) setTarget(({ pick }) => ({ value, pick: pick + 1 }));
    tabsRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  // Escape goes back to the list, unless it closed something first.
  const onEscape = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    const { target: element } = event;
    if (element instanceof Element && element.closest("input, textarea, select")) return;
    router.push(agentsHref({ range: presetRange(range) }));
  });
  useEffect(() => {
    // On the window, so it runs after the handler on the document that closes panels and menus.
    const listener = (event: KeyboardEvent) => onEscape(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  return (
    <>
      <ProfileLayout
        detail={detail}
        range={range}
        now={now}
        actions={canManage ? <RevokeButton agent={agent} /> : null}
        onPolicy={() => setIsPolicyOpen(true)}
        onIncidents={() => showIncidents()}
        onTargetIncidents={showIncidents}
      >
        <AgentTabs ref={tabsRef} detail={detail} tab={tab} target={target} onTab={setTab} />
      </ProfileLayout>
      {isPolicyOpen ? (
        <PolicyPanel agent={agent} canUpload={canManage} onClose={() => setIsPolicyOpen(false)} />
      ) : null}
    </>
  );
}

function RevokeButton({ agent: { id, name, isRevoked } }: { agent: AgentDetail["agent"] }) {
  const { confirm } = useOverlays();
  const [save, isSaving] = useSave();

  if (isRevoked)
    return (
      <Button
        icon="play"
        disabled={isSaving}
        onClick={() => save(() => setAgentRevoked(id, false), `${name} restored`)}
      >
        Restore agent
      </Button>
    );

  const revoke = async () => {
    const isSure = await confirm({
      title: `Revoke ${name}?`,
      body: "Its calls are refused until an admin restores it.",
      action: "Revoke agent",
      destructive: true,
    });
    if (isSure) save(() => setAgentRevoked(id, true), `${name} revoked`);
  };
  return (
    <Button variant="danger" icon="ban" disabled={isSaving} onClick={revoke}>
      Revoke agent
    </Button>
  );
}
