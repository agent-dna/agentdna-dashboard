import Link from "next/link";
import type { KeyboardEvent, MouseEvent } from "react";

import { Avatar } from "@/components/ix/avatar";
import { AssetIcon } from "@/components/ui/asset-icon";
import type { Intent } from "@/lib/api/intents";
import { shortenId } from "@/lib/format";
import { intentHref } from "@/lib/routes";

import { creatorOf, mainCodeOf, type Result, resultLabels, resultOf } from "../_lib";

export const resultIcons: Record<Result, "no" | "warning" | "ok"> = {
  blocked: "no",
  warning: "warning",
  successful: "ok",
};

/** The Classic layout: the prompt over its code, with compact app icons. */
export function ClassicList({
  intents,
  onOpen,
}: {
  intents: readonly Intent[];
  onOpen: (intent: Intent) => void;
}) {
  return (
    <div className="in-body" role="table" aria-label="Intents">
      <div className="in-th" role="row">
        <span role="columnheader">
          Prompt<em> · code</em>
        </span>
        <span role="columnheader">Apps</span>
        <span role="columnheader">Agents</span>
        <span role="columnheader">Created by</span>
        <span role="columnheader" aria-label="Open" />
      </div>
      {intents.map((intent) => (
        <ClassicRow key={intent.intentID} intent={intent} onOpen={() => onOpen(intent)} />
      ))}
    </div>
  );
}

function ClassicRow({ intent, onOpen }: { intent: Intent; onOpen: () => void }) {
  const result = resultOf(intent);
  const code = mainCodeOf(intent);
  const creator = creatorOf(intent);
  const apps = intent.apps.map((app) => app.name || shortenId(app.did));

  return (
    <div
      className="in-tr"
      role="row"
      tabIndex={0}
      onClick={(event: MouseEvent) => {
        // The link opens the page itself, also in a new tab.
        if (event.target instanceof Element && event.target.closest("a")) return;
        onOpen();
      }}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key !== "Enter" || event.target !== event.currentTarget) return;
        event.preventDefault();
        onOpen();
      }}
    >
      <span className="c-pr" role="cell">
        <AssetIcon name={resultIcons[result]} size={14} />
        <span className="sr">{resultLabels[result]}</span>
        <span className="pr">
          <b title={intent.titleFull}>{intent.titleFull}</b>
          <span className="ln">
            {code ? (
              <>
                <span className={`code sev-${code.level}`} title={`Severity: ${code.severity}`}>
                  {code.code}
                </span>
                <span className="i-lb">{code.title}</span>
              </>
            ) : (
              <span className="i-none">No code · {resultLabels[result].toLowerCase()}</span>
            )}
          </span>
        </span>
      </span>
      <span className="i-c-apps" role="cell">
        {apps.slice(0, 4).map((name, index) => (
          <span key={index} className="i-ico" role="img" aria-label={name} title={name}>
            {name.charAt(0)}
          </span>
        ))}
        {apps.length > 4 ? (
          <span className="more" title={apps.slice(4).join(", ")}>
            +{apps.length - 4}
          </span>
        ) : null}
      </span>
      <span className="c-ag" role="cell">
        <span className="ag">
          <AssetIcon name="agent" size={14} />
          {intent.agentsCount} {intent.agentsCount === 1 ? "agent" : "agents"}
        </span>
      </span>
      <span className="c-by" role="cell">
        <Avatar name={creator} />
        <span className="truncate" title={creator}>
          {creator}
        </span>
      </span>
      <span className="c-view" role="cell">
        <Link
          className="i-view"
          href={intentHref(intent.intentID)}
          prefetch={false}
          tabIndex={-1}
          aria-label="View intent"
        >
          View
        </Link>
        <AssetIcon name="arrow" size={12} />
      </span>
    </div>
  );
}
