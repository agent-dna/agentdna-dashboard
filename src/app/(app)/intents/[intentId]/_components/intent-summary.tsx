"use client";

import type { ReactNode } from "react";

import { AppLogo } from "@/components/ui/app-logo";
import { AssetIcon } from "@/components/ui/asset-icon";
import { Icon } from "@/components/ui/icon";
import type { IntentFlow } from "@/lib/intent-page/flow";

export type IntentSummaryProps = {
  flow: IntentFlow;
  /** E.g. "Dec 10, 09:40". */
  startedAt: string;
  onAgents: () => void;
  onApps: () => void;
};

/** The prompt, and one row of facts. */
export function IntentSummary({ flow, startedAt, onAgents, onApps }: IntentSummaryProps) {
  return (
    <section className="in-sum" aria-label="Summary">
      <p className="i-prompt" title={flow.prompt}>
        {flow.prompt}
      </p>
      <div className="facts">
        <Fact label="Owner">
          <b>{flow.owner.name}</b>
          {flow.owner.isVerified ? <AssetIcon name="verified" size={12} /> : null}
        </Fact>
        {flow.agents.length > 0 ? (
          <Fact label="Agents" onClick={onAgents}>
            <Icon family="ix-i" name="bot" />
            <b title={flow.agents.join(", ")}>{flow.agents.join(", ")}</b>
          </Fact>
        ) : null}
        {flow.apps.length > 0 ? (
          <Fact label="Apps" onClick={onApps}>
            {flow.apps.map((app) => (
              <span key={app} className="ap">
                <AppLogo name={app} size={16} />
                <b>{app}</b>
              </span>
            ))}
          </Fact>
        ) : null}
        <Fact label="Started">
          <b>{startedAt}</b>
        </Fact>
      </div>
    </section>
  );
}

function Fact({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  const content = (
    <>
      <span>{label}</span>
      <p>{children}</p>
    </>
  );
  return onClick ? (
    <button type="button" className="f" onClick={onClick}>
      {content}
    </button>
  ) : (
    <div className="f">{content}</div>
  );
}
