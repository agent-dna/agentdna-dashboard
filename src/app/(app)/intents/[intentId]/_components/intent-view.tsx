"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useReducer, useState, useSyncExternalStore } from "react";

import { useOverlays } from "@/components/overlays/overlay-context";
import { useSave } from "@/components/overlays/use-save";
import { AssetIcon } from "@/components/ui/asset-icon";
import { reviewIntent } from "@/lib/api/actions";
import { formatDateParts } from "@/lib/format";
import type { IntentFlow } from "@/lib/intent-page/flow";
import {
  type Playback,
  type PlaybackAction,
  reducePlayback,
  startPlayback,
  tickDelay,
} from "@/lib/intent-page/playback";
import { agentsHref } from "@/lib/routes";
import { useHydrated } from "@/lib/use-hydrated";
import { cn } from "@/lib/utils";

import { FlowCanvas } from "./flow-canvas";
import type { TimeText } from "./hop-details";
import { HopList } from "./hop-list";
import { type IntentBack, intentsBack } from "./intent-back";
import { IntentBar } from "./intent-bar";
import { IntentSummary } from "./intent-summary";
import { PlaybackBar } from "./playback-bar";

/** Intents opened since the page loaded. The run plays by itself only the first time. */
const visited = new Set<string>();

const STILL = "(prefers-reduced-motion: reduce)";
const subscribeToMotion = (listener: () => void) => {
  const query = matchMedia(STILL);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
};
const usePrefersStill = () =>
  useSyncExternalStore(
    subscribeToMotion,
    () => matchMedia(STILL).matches,
    () => false,
  );

function downloadJson(name: string, data: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const resultIcons = {
  blocked: "ban",
  warning: "alert12-amber",
  successful: "check-green",
} as const;

export function IntentView({
  flow,
  back = intentsBack,
}: {
  flow: IntentFlow;
  /** The page it was opened from. */
  back?: IntentBack;
}) {
  const router = useRouter();
  const { closeTopmost } = useOverlays();
  const isStill = usePrefersStill();
  const [playback, dispatch] = useReducer(
    (state: Playback, action: PlaybackAction) => reducePlayback({ flow, isStill }, state, action),
    undefined,
    () => startPlayback(flow, !visited.has(flow.id)),
  );
  const [tab, setTab] = useState<"chain" | "resources">("chain");
  const [save, isSaving] = useSave();
  const { isReviewed } = flow;

  useEffect(() => void visited.add(flow.id), [flow.id]);

  useEffect(() => {
    const delay = tickDelay(flow, playback);
    if (delay === null) return;
    const timer = setTimeout(() => dispatch({ type: "tick" }), delay);
    return () => clearTimeout(timer);
  }, [flow, playback]);

  const toggleReviewed = () =>
    save(
      () => reviewIntent(flow.id, !flow.isReviewed),
      flow.isReviewed ? "Review undone" : "Marked reviewed",
    );

  const run = (action: PlaybackAction) => {
    if (action.type === "open" || action.type === "node") setTab("chain");
    dispatch(action);
  };

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    const { target } = event;
    if (target instanceof Element && target.closest("input, textarea, select, [role=dialog]"))
      return;

    if (event.key === "Escape") {
      event.preventDefault();
      if (closeTopmost()) return;
      if (playback.mode === "sequence") run({ type: "showAll" });
      else if (playback.isOpen) run({ type: "close" });
      else if (playback.node) run({ type: "node", node: playback.node });
      else router.push(back.href);
    } else if (event.key === "ArrowRight" || event.key === "j") {
      event.preventDefault();
      run({ type: "step", by: 1 });
    } else if (event.key === "ArrowLeft" || event.key === "k") {
      event.preventDefault();
      run({ type: "step", by: -1 });
    } else if (event.key === " ") {
      // Space presses the focused button or link.
      if (target instanceof Element && target.closest("button, a")) return;
      event.preventDefault();
      run({ type: "play" });
    }
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event);
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, []);

  // The server doesn't know the viewer's time zone, so the first render uses UTC.
  const timeZone = useHydrated() ? undefined : "UTC";
  const formatTime = (iso: string): TimeText => {
    const { date, clockWithSeconds } = formatDateParts(iso, timeZone);
    return { date, clock: clockWithSeconds };
  };
  const timeAt = (seconds: number): TimeText => {
    const time = formatTime(
      new Date(Date.parse(flow.startedAt) + Math.floor(seconds) * 1000).toISOString(),
    );
    const fraction = seconds % 1;
    return fraction > 0 ? { ...time, clock: time.clock + fraction.toFixed(2).slice(1) } : time;
  };
  const start = formatDateParts(flow.startedAt, timeZone);

  const result = (
    <>
      <AssetIcon name={resultIcons[flow.result]} size={12} />
      {flow.statusLabel}
    </>
  );
  const mainHop = flow.notice?.hop;

  return (
    <>
      <IntentBar
        id={flow.id}
        back={back}
        status={
          <>
            {mainHop === undefined ? (
              <span className="i-pill">{result}</span>
            ) : (
              <button
                type="button"
                className="i-pill"
                title={`Open hop ${mainHop}`}
                onClick={() => run({ type: "open", hop: mainHop })}
              >
                {result}
              </button>
            )}
            <span className="i-pill">
              <AssetIcon name={isReviewed ? "check-green" : "dashed"} size={12} />
              {isReviewed ? "Reviewed" : "Not reviewed"}
            </span>
          </>
        }
        actions={
          <>
            <button
              type="button"
              className={cn("mk", !isReviewed && "acc-do")}
              disabled={isSaving}
              onClick={toggleReviewed}
            >
              <AssetIcon name="check" size={12} />
              {isReviewed ? "Undo review" : "Mark reviewed"}
            </button>
            <button
              type="button"
              className="exp"
              onClick={() => downloadJson(`intent-${flow.id}.json`, flow)}
            >
              <AssetIcon name="dl" size={13} />
              Export JSON
            </button>
          </>
        }
      />
      <IntentSummary
        flow={flow}
        startedAt={`${start.date}, ${start.clock}`}
        onAgents={() => router.push(agentsHref())}
        onApps={() => setTab("resources")}
      />
      <FlowCanvas
        flow={flow}
        playback={playback}
        onSelectNode={(node) => run({ type: "node", node })}
        timeAt={timeAt}
        list={
          <HopList
            flow={flow}
            playback={playback}
            dispatch={run}
            tab={tab}
            onTabChange={setTab}
            timeAt={timeAt}
            formatTime={formatTime}
          />
        }
        controls={<PlaybackBar flow={flow} playback={playback} dispatch={run} />}
      />
    </>
  );
}
