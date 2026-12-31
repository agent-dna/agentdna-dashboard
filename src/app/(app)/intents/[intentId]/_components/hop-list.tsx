"use client";

import { Fragment, useEffect, useEffectEvent, useRef, useState } from "react";

import { AppLogo, appLogoSrc } from "@/components/ui/app-logo";
import { AssetIcon } from "@/components/ui/asset-icon";
import { Icon } from "@/components/ui/icon";
import type { IntentFlow } from "@/lib/intent-page/flow";
import type { Playback, PlaybackAction } from "@/lib/intent-page/playback";
import { cn } from "@/lib/utils";

import { CheckTree } from "./checks";
import { Fold } from "./fold";
import { HopDetails, type TimeText } from "./hop-details";
import { HopMinimap } from "./hop-minimap";
import { HopRow } from "./hop-row";

export type HopListProps = {
  flow: IntentFlow;
  playback: Playback;
  dispatch: (action: PlaybackAction) => void;
  tab: "chain" | "resources";
  onTabChange: (tab: "chain" | "resources") => void;
  /** Time at a number of seconds into the run. */
  timeAt: (seconds: number) => TimeText;
  formatTime: (iso: string) => TimeText;
};

/** Shorter runs fit on screen and need no overview. */
const MINIMAP_FROM = 10;

/** Left side of the page: every hop in order, or the tools and apps. */
export function HopList(props: HopListProps) {
  const { flow, tab, onTabChange } = props;
  return (
    <section className="in-tl" aria-label="Details">
      <div className="i-tabs" role="group" aria-label="Show">
        <button
          type="button"
          className={tab === "chain" ? "on" : undefined}
          aria-pressed={tab === "chain"}
          onClick={() => onTabChange("chain")}
        >
          <AssetIcon name="list" size={13} />
          <b>Chain of custody</b>
          <span>{flow.hops.length}</span>
        </button>
        <button
          type="button"
          className={tab === "resources" ? "on" : undefined}
          aria-pressed={tab === "resources"}
          onClick={() => onTabChange("resources")}
        >
          <AssetIcon name="box" size={13} />
          <b>Services and apps</b>
          <span>{flow.resources.length}</span>
        </button>
      </div>
      {tab === "chain" ? <Chain {...props} /> : <Resources flow={flow} />}
    </section>
  );
}

function Resources({ flow }: { flow: IntentFlow }) {
  if (flow.resources.length === 0)
    return (
      <div className="ix-empty">
        <b>No services or apps</b>
        <span>The agents called none for this intent.</span>
      </div>
    );
  return (
    <div className="i-res">
      {flow.resources.map((resource) => (
        <div key={resource.name} className="rr">
          <span className="ic">
            {appLogoSrc(resource.name) || appLogoSrc(resource.host) ? (
              <AppLogo name={resource.name} host={resource.host} size={16} />
            ) : (
              <AssetIcon name={resource.icon} size={14} />
            )}
          </span>
          <span className="i-nm">
            <b title={resource.name}>{resource.name}</b>
            <span>{resource.detail}</span>
          </span>
          <span className="ok">
            {resource.trust === "Trusted" ? <AssetIcon name="check13-green" size={13} /> : null}
            {resource.trust}
          </span>
        </div>
      ))}
    </div>
  );
}

function Chain({ flow, playback, dispatch, timeAt, formatTime }: HopListProps) {
  const { hop: current, mode, isOpen, step, phase, flashed } = playback;
  const { hops, notice, warnings } = flow;
  const isSequence = mode === "sequence";

  const scrollRef = useRef<HTMLDivElement>(null);
  const treeRef = useRef<HTMLDivElement>(null);
  const rows = useRef(new Map<number, HTMLElement>());

  // Rejected calls show their credential right away.
  const [credentials, setCredentials] = useState<ReadonlySet<number>>(
    () => new Set(hops.filter((hop) => hop.status === "rejected").map((hop) => hop.n)),
  );
  const [visible, setVisible] = useState<{ first: number; last: number } | null>(null);
  /** Where the incident is when it is out of view. */
  const [jump, setJump] = useState<"up" | "down" | null>(null);

  const measure = useEffectEvent(() => {
    const box = scrollRef.current?.getBoundingClientRect();
    if (!box) return;
    const onScreen = hops
      .filter(({ n }) => {
        const row = rows.current.get(n)?.getBoundingClientRect();
        return row && row.bottom > box.top + 6 && row.top < box.bottom - 6;
      })
      .map(({ n }) => n);
    const first = onScreen[0];
    const last = onScreen.at(-1);
    if (first !== undefined && last !== undefined)
      setVisible((shown) =>
        shown?.first === first && shown.last === last ? shown : { first, last },
      );

    const target = notice && rows.current.get(notice.hop)?.getBoundingClientRect();
    const isKnown = notice && !(isSequence && notice.hop > current);
    if (!target || !isKnown || (isOpen && current === notice.hop)) setJump(null);
    else if (target.top > box.bottom - 24) setJump("down");
    else setJump(target.bottom < box.top + 24 ? "up" : null);
  });
  // After every change: rows open, close and grow.
  useEffect(() => {
    const frame = requestAnimationFrame(() => measure());
    return () => cancelAnimationFrame(frame);
  }, [playback, credentials]);
  useEffect(() => {
    const box = scrollRef.current;
    const update = () => measure();
    box?.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      box?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  // Keeps the current hop in view.
  useEffect(() => {
    const box = scrollRef.current;
    const row = rows.current.get(current);
    if (!box || !row) return;
    const top = row.offsetTop;
    const bottom = top + row.offsetHeight;
    const scrollTo = (y: number) => box.scrollTo({ top: Math.max(0, y), behavior: "smooth" });

    if (isOpen) scrollTo(top - 8);
    else if (flashed !== null) scrollTo(top - box.clientHeight * 0.4);
    else if (top < box.scrollTop + 8 || bottom > box.scrollTop + box.clientHeight - 8)
      scrollTo(isSequence ? top - box.clientHeight * 0.35 : top - 40);
  }, [current, isOpen, isSequence, flashed]);

  // Follows the checks as they appear, without losing their first line.
  useEffect(() => {
    const box = scrollRef.current;
    if (step === null || !box || !treeRef.current) return;
    const outer = box.getBoundingClientRect();
    const tree = treeRef.current.getBoundingClientRect();
    if (tree.bottom > outer.bottom - 12)
      box.scrollTop += Math.min(tree.bottom - outer.bottom + 12, tree.top - outer.top - 8);
  }, [step]);

  const scrollToHop = (n: number) => {
    const row = rows.current.get(n);
    scrollRef.current?.scrollTo({ top: Math.max(0, (row?.offsetTop ?? 0) - 8) });
  };
  const toggleCredential = (n: number) =>
    setCredentials((open) => {
      const next = new Set(open);
      if (!next.delete(n)) next.add(n);
      return next;
    });
  const openHop = (hop: number) => dispatch({ type: "open", hop });

  const start = timeAt(0);
  const end = timeAt(flow.duration);
  const pause = longestPause(flow);

  return (
    <>
      <div className="trk">
        <div className="hh">
          <span className="l">
            <b>Hops</b>
            {warnings ? (
              <button
                type="button"
                className="wchip"
                title={`Open hop ${warnings.hop}`}
                onClick={() => openHop(warnings.hop)}
              >
                <AssetIcon name="alert12-amber" size={12} />
                {warnings.count} {warnings.count === 1 ? "warning" : "warnings"}
              </button>
            ) : null}
          </span>
          <span>
            {flow.duration} s · {hops.length} hops · {start.clock} – {end.clock}
          </span>
        </div>
        {hops.length >= MINIMAP_FROM ? (
          <HopMinimap
            hops={hops}
            current={current}
            isSequence={isSequence}
            visible={visible}
            onScrollTo={scrollToHop}
            onSelect={(hop) => dispatch({ type: "select", hop })}
          />
        ) : null}
        {pause ? (
          <p className="pz">
            <Icon family="ix-i" name="clock" />
            {Math.round(pause.seconds)} s pause before hop {pause.hop}
          </p>
        ) : null}
      </div>
      <div className="i-hr" />
      <div className="scw">
        <div ref={scrollRef} className="scroll">
          <div className="list">
            {hops.map((hop) => {
              const isCurrent = hop.n === current;
              return (
                <Fragment key={hop.n}>
                  <HopRow
                    ref={(element) => {
                      if (element) rows.current.set(hop.n, element);
                      return () => void rows.current.delete(hop.n);
                    }}
                    hop={hop}
                    isCurrent={isCurrent}
                    isOpen={isCurrent && isOpen}
                    isPending={isSequence && hop.n > current}
                    isNow={isSequence && isCurrent}
                    isFlashed={flashed === hop.n}
                    step={isCurrent ? step : null}
                    showsCredential={credentials.has(hop.n)}
                    onToggle={() => dispatch({ type: "toggle", hop: hop.n })}
                    onToggleCredential={() => toggleCredential(hop.n)}
                  />
                  {isCurrent && isOpen ? (
                    <HopDetails
                      hop={hop}
                      step={step}
                      time={timeAt(hop.seconds)}
                      formatTime={formatTime}
                      onOpenHop={openHop}
                      treeRef={treeRef}
                    />
                  ) : isCurrent && isSequence && hop.checks ? (
                    <Fold className="ck-under" isFolding={phase === "fold"}>
                      <CheckTree ref={treeRef} checks={hop.checks} step={step} />
                    </Fold>
                  ) : null}
                </Fragment>
              );
            })}
          </div>
        </div>
        {notice && jump ? (
          <button
            type="button"
            className={cn("in-jump", notice.tone === "warning" && "wj", jump === "up" && "up")}
            onClick={() => openHop(notice.hop)}
          >
            <AssetIcon
              name={notice.tone === "warning" ? "alert12-amber" : "shieldx-red"}
              size={13}
            />
            <b>{notice.title}</b>
            <Icon family="ix-i" name="arrowD" />
          </button>
        ) : null}
      </div>
    </>
  );
}

/** The longest gap between two hops, when it is a big share of the run. */
function longestPause({ hops, duration }: IntentFlow) {
  const gaps = hops.slice(1).map((hop, index) => ({
    hop: hop.n,
    seconds: hop.seconds - (hops[index]?.seconds ?? 0),
  }));
  const longest = gaps.reduce((most, gap) => (gap.seconds > most.seconds ? gap : most), {
    hop: 0,
    seconds: 0,
  });
  return longest.seconds >= 3 && longest.seconds >= duration * 0.2 ? longest : undefined;
}
