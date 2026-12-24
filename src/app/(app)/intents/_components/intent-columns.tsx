import Link from "next/link";

import { AppTile } from "@/components/ix/app-tile";
import { Avatar } from "@/components/ix/avatar";
import { Badge, CodeBadge, MoreBadge } from "@/components/ix/badge";
import type { Column } from "@/components/ix/data-table";
import { Icon } from "@/components/ui/icon";
import type { Intent } from "@/lib/api/intents";
import { formatDateParts, formatTimeAgo, shortenId } from "@/lib/format";
import { intentHref } from "@/lib/routes";

import { creatorOf, mainCodeOf, resultLabels, resultOf } from "../_lib";
import { getColumnOrder, isHideable, type MovableColumn, type TableView } from "./use-table-view";

const DAY = 24 * 60 * 60 * 1000;

export type ColumnId = MovableColumn | "view";

type Options = {
  view: TableView;
  /** "Now" for relative times. */
  now: number;
  timeZone: string | undefined;
  /** Narrower columns, for a small window. */
  isTight: boolean;
};

const widths: Record<ColumnId, { normal: string; tight: string }> = {
  apps: { normal: "132px", tight: "112px" },
  prompt: { normal: "minmax(220px, 1fr)", tight: "minmax(176px, 1fr)" },
  n: { normal: "48px", tight: "44px" },
  result: { normal: "100px", tight: "104px" },
  code: { normal: "168px", tight: "136px" },
  agents: { normal: "192px", tight: "168px" },
  by: { normal: "112px", tight: "104px" },
  time: { normal: "92px", tight: "88px" },
  view: { normal: "40px", tight: "36px" },
};

export function getColumns({ view, now, timeZone, isTight }: Options): Column<Intent, ColumnId>[] {
  const promptHidden = view.hidden.includes("prompt");

  const columns: Record<ColumnId, Omit<Column<Intent>, "id" | "width">> = {
    apps: {
      header: "Apps",
      tip: "Apps the intent touched.",
      cellClassName: "c-apps",
      cell: ({ apps }) => {
        const names = apps.map((app) => app.name || shortenId(app.did));
        // Narrow cells have room for three tiles, or for two and the "+2".
        const limit = isTight && names.length > 3 ? 2 : 3;
        return (
          <>
            {names.slice(0, limit).map((name, index) => (
              <AppTile key={index} name={name} />
            ))}
            {names.length > limit ? (
              <MoreBadge count={names.length - limit} title={names.slice(limit).join(", ")} />
            ) : null}
          </>
        );
      },
    },
    prompt: {
      header: "Prompt",
      tip: "What the person asked the agents to do.",
      cellClassName: "c-pr",
      cell: (intent) => (
        <span className="t" title={intent.titleFull}>
          {intent.titleFull}
        </span>
      ),
    },
    n: {
      header: "#",
      tip: "Interactions: how many interactions the agents made for this intent: each call between a person, an agent, the gateway or an app.",
      cellClassName: "c-n",
      sort: {},
      cell: ({ interactionsCount }) => (
        <span title={`${interactionsCount} interactions`}>
          {interactionsCount.toLocaleString("en-US")}
        </span>
      ),
    },
    result: {
      header: "Result",
      tip: "Blocked: AgentDNA stopped it. Warning: it went through, but take a look. Successful: done, no issues.",
      sort: {},
      cell: (intent) => {
        const result = resultOf(intent);
        return <Badge tone={result}>{resultLabels[result]}</Badge>;
      },
    },
    code: {
      header: "Code",
      tip: "Why AgentDNA stopped or flagged it. Red = critical, red-orange = high, orange = low.",
      cellClassName: "c-code",
      sort: {},
      cell: (intent) => {
        const code = mainCodeOf(intent);
        if (!code) return <span className="ix-nil">—</span>;
        return (
          <>
            <CodeBadge severity={code.level} title={`Severity: ${code.severity}`}>
              {code.code}
            </CodeBadge>
            <span className="lb" title={code.title}>
              {code.title}
            </span>
          </>
        );
      },
    },
    agents: {
      header: "Agents",
      tip: "Agents that worked on it.",
      cellClassName: "c-ag",
      sort: {},
      // The list API sends only a count. Names and LHI scores go here once it sends them.
      cell: ({ agentsCount }) => (
        <span className="ix-ag">
          <Icon family="ix-i" name="agent" />
          {agentsCount} {agentsCount === 1 ? "agent" : "agents"}
        </span>
      ),
    },
    by: {
      header: "Created by",
      tip: "The person who started the intent.",
      cellClassName: "c-by",
      sort: {},
      cell: (intent) => {
        const name = creatorOf(intent);
        return (
          <>
            <Avatar name={name} />
            <span className="truncate" title={name}>
              {name}
            </span>
          </>
        );
      },
    },
    time: {
      header: "When",
      tip: "When the intent was last active. The list shows the newest first.",
      cellClassName: "c-time",
      sort: { direction: "down" },
      cell: ({ lastInteractionAt }) => {
        const { date, clock, clockWithSeconds } = formatDateParts(lastInteractionAt, timeZone);
        const isRecent = now - Date.parse(lastInteractionAt) < DAY;
        return (
          <>
            <b title={`${date}, ${clockWithSeconds}`}>{formatTimeAgo(lastInteractionAt, now)}</b>
            <em>{isRecent ? clock : `${date}, ${clock}`}</em>
          </>
        );
      },
    },
    view: {
      header: "",
      pinned: true,
      cellClassName: "c-view",
      // The row itself is in the tab order and opens with Enter.
      cell: ({ intentID }) => (
        <Link
          className="ix-go"
          href={intentHref(intentID)}
          prefetch={false}
          tabIndex={-1}
          aria-label="Open intent"
        >
          <Icon family="ix-i" name="chevron-right" />
        </Link>
      ),
    },
  };

  const hidden = new Set<ColumnId>(view.hidden);
  const order: ColumnId[] = [...getColumnOrder(view), "view"];
  return order
    .filter((id) => !hidden.has(id))
    .map((id) => ({
      id,
      hideable: isHideable(id),
      // Agents takes the spare width when the prompt, normally the flexible column, is hidden.
      width:
        id === "agents" && promptHidden
          ? "minmax(168px, 1fr)"
          : widths[id][isTight ? "tight" : "normal"],
      ...columns[id],
    }));
}
