import type { KeyboardEvent } from "react";

import { AppLogo, appLogoSrc } from "@/components/ui/app-logo";
import { AssetIcon } from "@/components/ui/asset-icon";
import type { CardChip, CardIcon as CardIconName, CardState, Dot } from "@/lib/intent-page/card";
import type { FlowHop, FlowNode } from "@/lib/intent-page/flow";
import { cn } from "@/lib/utils";

import { CardIcon } from "./card-icon";
import { checksOutcome, checksTitle, CheckTree } from "./checks";
import { Fold } from "./fold";
import type { TimeText } from "./hop-details";

const dotLabels: Record<Dot, string> = {
  ok: "passed",
  fail: "failed",
  warn: "warning",
  quiet: "warning only",
  none: "not yet",
};
const checkLabels: Record<FlowNode["kind"], string> = {
  person: "Okta sign-in",
  "sign-in": "Okta sign-in",
  record: "GRADE",
  agent: "GRADE and safe listing",
  gateway: "Gateway checks",
  app: "Calls delivered",
};
const chipTones: Record<NonNullable<CardChip["tone"]>, string> = {
  red: "i-red",
  "lhi-red": "lhi i-r",
  "lhi-orange": "lhi o",
  "lhi-yellow": "lhi y",
  "lhi-green": "lhi g",
};
const bannerTones = { red: "b-r", warn: "b-w", quiet: "b-q" };

export type NodeCardProps = {
  node: FlowNode;
  state: CardState;
  /** The person's tick shows once they are checked. */
  showsTick: boolean;
  isOn: boolean;
  isSelected: boolean;
  isDim: boolean;
  isPending: boolean;
  /** The hop whose checks open inside this card. */
  open?: { hop: FlowHop; step: number | null; time: TimeText; isFolding: boolean };
  onSelect: () => void;
};

/** One person, agent, gateway or app on the flow. */
export function NodeCard({
  node,
  state,
  showsTick,
  isOn,
  isSelected,
  isDim,
  isPending,
  open,
  onSelect,
}: NodeCardProps) {
  const { banner, chips } = state;

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    event.stopPropagation();
    onSelect();
  };

  return (
    <div
      className={cn(
        "in-node nc",
        `k-${node.kind}`,
        isOn && "on",
        isSelected && "sel",
        isDim && "dim",
        isPending && "pend",
        open && "xp",
      )}
      style={{ left: node.x, top: node.y, width: 292 }}
      role="button"
      tabIndex={0}
      aria-label={[node.name, node.subtitle, banner?.text].filter(Boolean).join(", ")}
      aria-pressed={isSelected}
      title={isSelected ? "Show the whole chain" : "Jump to this node’s first hop"}
      onClick={onSelect}
      onKeyDown={onKeyDown}
    >
      {banner ? (
        <div className={cn("nc-ban", bannerTones[banner.tone])}>
          <CardIcon name={banner.icon} />
          <span>{banner.text}</span>
        </div>
      ) : null}
      <div className={cn("nc-in", banner?.tone === "red" && "red")}>
        <div className="nc-h">
          <span className="ic">
            {(node.kind === "app" || node.kind === "gateway") && appLogoSrc(node.name) ? (
              <AppLogo name={node.name} size={16} />
            ) : (
              <AssetIcon name={node.icon} size={14} />
            )}
          </span>
          <span className="nc-t">
            <b>
              <span title={node.name}>{node.name}</span>
              {node.isVerified && showsTick ? <AssetIcon name="verified" size={12} /> : null}
            </b>
            <em className={node.isHost ? "m" : undefined} title={node.subtitle}>
              {node.subtitle}
            </em>
          </span>
          <span className="nc-st">
            {state.check ? (
              <Tile icon="check" dot={state.check} label={checkLabels[node.kind]} />
            ) : null}
            <Tile icon="key" dot={state.credential} label="Credential" />
          </span>
        </div>
        <div className="nc-f">
          {chips.map((chip, index) => (
            <span
              key={index}
              className={cn("nc-c", chip.tone && chipTones[chip.tone])}
              title={chip.title}
            >
              {chip.icon ? <CardIcon name={chip.icon} /> : null}
              {chip.before}
              {chip.strong ? <b>{chip.strong}</b> : null}
              {chip.after}
            </span>
          ))}
          {chips.length === 0 ? <span className="nc-e">{state.hint}</span> : null}
        </div>
        {open ? <OpenChecks {...open} /> : null}
      </div>
    </div>
  );
}

function Tile({ icon, dot, label }: { icon: CardIconName; dot: Dot; label: string }) {
  return (
    <span className={`nc-tl d-${dot}`} title={`${label}: ${dotLabels[dot]}`}>
      <CardIcon name={icon} />
      <i />
    </span>
  );
}

function OpenChecks({ hop, step, time, isFolding }: NonNullable<NodeCardProps["open"]>) {
  if (!hop.checks) return null;
  const outcome = checksOutcome(hop.checks, step);
  return (
    // Reading or scrolling the checks shouldn't select the card.
    <div onClick={(event) => event.stopPropagation()}>
      <Fold key={hop.n} isFolding={isFolding} className="nc-x nc-open">
        <div className="nc-xh">
          <b>{checksTitle(hop)}</b>
          <span className={outcome.className}>{outcome.text}</span>
        </div>
        <div className="nc-xb">
          <CheckTree checks={hop.checks} step={step} isSmall />
          {hop.status === "incident" && step === null ? (
            <dl className="nc-why">
              <dt>Incident</dt>
              <dd>{hop.issue}</dd>
              {hop.description ? (
                <>
                  <dt>Reason</dt>
                  <dd>{hop.description}</dd>
                </>
              ) : null}
              <dt>Time</dt>
              <dd>
                {time.date}, {time.clock}
              </dd>
            </dl>
          ) : null}
        </div>
      </Fold>
    </div>
  );
}
