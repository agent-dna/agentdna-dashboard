import type { KeyboardEvent, Ref } from "react";

import { AssetIcon } from "@/components/ui/asset-icon";
import type { FlowHop } from "@/lib/intent-page/flow";
import { cn } from "@/lib/utils";

import { CheckPill } from "./checks";
import { toneClass } from "./hop-details";

export type HopRowProps = {
  hop: FlowHop;
  isCurrent: boolean;
  isOpen: boolean;
  /** Still to come in the playback. */
  isPending: boolean;
  /** The hop being played or stepped to. */
  isNow: boolean;
  isFlashed: boolean;
  step: number | null;
  showsCredential: boolean;
  onToggle: () => void;
  onToggleCredential: () => void;
  ref: Ref<HTMLDivElement>;
};

/** One hop in the list. */
export function HopRow({
  hop,
  isCurrent,
  isOpen,
  isPending,
  isNow,
  isFlashed,
  step,
  showsCredential,
  onToggle,
  onToggleCredential,
  ref,
}: HopRowProps) {
  const isIncident = hop.status === "incident";
  const isRejected = hop.status === "rejected";
  const hasCredential = hop.credentialLines.length > 0;

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target !== event.currentTarget) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    event.stopPropagation();
    onToggle();
  };

  return (
    <div
      ref={ref}
      className={cn(
        "hp",
        hop.kind === "check" && "hp-g",
        isIncident && "hinc",
        isRejected && "hrej",
        hop.status === "warning" && "hwarn",
        isCurrent && "i-cur",
        isOpen && "ex",
        isPending && "pend",
        isNow && "ck-now",
        isFlashed && "flash",
      )}
      role="button"
      tabIndex={0}
      aria-expanded={isOpen}
      aria-current={isCurrent ? "step" : undefined}
      onClick={onToggle}
      onKeyDown={onKeyDown}
    >
      <span className="hn">{hop.n}</span>
      <div className="i-hc">
        <b>{hop.title}</b>
        <span className="ds wrap-anywhere">{hop.description}</span>
        {hop.legs ? (
          <span className="hop-legs">
            {hop.legs.map((leg) => (
              <span key={leg.from}>
                {leg.from} → {leg.to}
              </span>
            ))}
          </span>
        ) : null}
        {!isOpen && (hop.checks || hasCredential) ? (
          <span className="ck-l">
            {hop.checks ? <CheckPill checks={hop.checks} step={step} /> : null}
            {hasCredential ? (
              <button
                type="button"
                className={cn("cri", isRejected && "i-red")}
                aria-expanded={showsCredential}
                onClick={(event) => {
                  event.stopPropagation();
                  onToggleCredential();
                }}
              >
                <AssetIcon name={isRejected ? "key-red" : "key-grey"} size={11} />
                Credential info
                <AssetIcon name="cd-red" size={11} className={cn(showsCredential && "up")} />
              </button>
            ) : null}
          </span>
        ) : null}
        {!isOpen && showsCredential && hasCredential ? (
          <div className="legs">
            {hop.credentialLines.map((line, index) => (
              <p key={index}>
                <span>{line.label}</span>
                <span className="i-v wrap-anywhere">{line.value}</span>
                <b className={toneClass(line.outcome.tone)}>{line.outcome.text}</b>
              </p>
            ))}
          </div>
        ) : null}
      </div>
      <span className="i-hr">
        <span className="tm">+{Math.floor(hop.seconds)}s</span>
        <AssetIcon name={isIncident ? "cr-red" : "cr"} size={13} />
      </span>
    </div>
  );
}
