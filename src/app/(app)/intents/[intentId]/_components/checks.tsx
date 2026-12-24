import { type ReactNode, type Ref, useEffect, useRef } from "react";

import {
  type Check,
  type CheckProgress,
  type CheckResult,
  type FlowHop,
  type HopChecks,
  progressOf,
} from "@/lib/intent-page/flow";
import { cn } from "@/lib/utils";

const dot = (fill: string, mark: ReactNode) => (
  <>
    <circle cx="8" cy="8" r="7" fill={fill} />
    {mark}
  </>
);

const marks: Record<CheckResult | "run", ReactNode> = {
  ok: dot(
    "#3c3f46",
    <path
      d="M5 8.3l2 2 4-4.3"
      fill="none"
      stroke="#fff"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />,
  ),
  fail: dot(
    "#d62000",
    <path
      d="M5.7 5.7l4.6 4.6M10.3 5.7l-4.6 4.6"
      stroke="#fff"
      strokeWidth="1.6"
      strokeLinecap="round"
    />,
  ),
  warn: dot(
    "#c2650f",
    <>
      <path d="M8 4.6v4.1" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="8" cy="11.1" r="1" fill="#fff" />
    </>,
  ),
  quiet: (
    <>
      <circle
        cx="8"
        cy="8"
        r="6.4"
        fill="#fff"
        stroke="#9599a0"
        strokeWidth="1.2"
        strokeDasharray="2.4 1.9"
      />
      <path d="M5.6 8h4.8" stroke="#6b6f76" strokeWidth="1.4" strokeLinecap="round" />
    </>
  ),
  skip: <circle cx="8" cy="8" r="6.4" fill="#fff" stroke="#c9cbd1" strokeWidth="1.2" />,
  run: (
    <>
      <circle cx="8" cy="8" r="6.2" fill="#fff" stroke="#e4e4e8" strokeWidth="1.6" />
      <path
        d="M8 1.8a6.2 6.2 0 0 1 6.2 6.2"
        fill="none"
        stroke="#3d45a8"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </>
  ),
};

function CheckMark({ result }: { result: CheckResult | "run" }) {
  return (
    <span className={cn("ck-ic", result === "run" && "spin")}>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        {marks[result]}
      </svg>
    </span>
  );
}

function Envelope({ isOpen }: { isOpen: boolean }) {
  return (
    <span className="ck-env" title={isOpen ? "Envelope opened" : "Opening the envelope"}>
      <svg
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {isOpen ? (
          <>
            <path d="M2 7.3L8 3l6 4.3V13a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z" />
            <path d="M2.5 7.6L8 11.3l5.5-3.7" />
          </>
        ) : (
          <>
            <rect x="2" y="4" width="12" height="9" rx="1.5" />
            <path d="M2.6 4.9L8 9l5.4-4.1" />
          </>
        )}
      </svg>
    </span>
  );
}

type PartKind = NonNullable<Check["parts"]>["of"];

/** What a running check says: `short` on the flow, otherwise in the list. */
function runningText(
  { check, parts }: CheckProgress,
  partOf: PartKind | undefined,
  short: boolean,
) {
  const what = partOf ?? check.parts?.of;
  if (short) return { envelope: "opening…", hop: "recording…", none: "checking…" }[what ?? "none"];
  if (partOf) return partOf === "envelope" ? "Opening…" : "Recording…";
  if (!check.parts) return "Checking…";
  const count = `${Math.max(1, parts.length)} of ${check.parts.items.length}…`;
  return check.parts.of === "hop" ? `Recording hop ${count}` : `Opening envelope ${count}`;
}

/**
 * The checks of a hop, one under the other. While they play, only the ones that have started show.
 * `isSmall`: one line per check, for the cards on the flow.
 */
export function CheckTree({
  checks,
  step,
  isSmall = false,
  ref,
}: {
  checks: HopChecks;
  step: number | null;
  isSmall?: boolean;
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    <div ref={ref} className={cn("ck-tree", isSmall && "mini")}>
      {progressOf(checks.items, step).map((progress) => (
        <CheckRow key={progress.check.name} progress={progress} isSmall={isSmall} />
      ))}
    </div>
  );
}

function CheckRow({
  progress,
  partOf,
  isSmall,
}: {
  progress: CheckProgress;
  partOf?: PartKind;
  isSmall: boolean;
}) {
  const { check, state, isNew, parts } = progress;
  const isRunning = state === "running";
  const code = isRunning ? undefined : check.code;
  const running = isRunning ? runningText(progress, partOf, isSmall) : undefined;

  return (
    <div className={cn("ck-i", isRunning ? "run" : "done", `r-${check.result}`, isNew && "nw")}>
      <CheckMark result={isRunning ? "run" : check.result} />
      <div className="ck-b">
        <p className="ck-n">
          {partOf === "envelope" ? <Envelope isOpen={!isRunning} /> : null}
          <b>{check.name}</b>
          {isSmall ? (
            <span className={cn("ck-m", isRunning && "ck-run")}>{running ?? check.short}</span>
          ) : null}
        </p>
        {!isSmall && (running || check.detail || check.code) ? (
          <p className="ck-s">
            {running ? <span className="ck-run">{running}</span> : check.detail}
            {code ? (
              <>
                {" "}
                <code>{code}</code>
              </>
            ) : null}
          </p>
        ) : null}
        {check.parts ? (
          <Parts isList={check.parts.of === "hop"} isRunning={isRunning} count={parts.length}>
            {parts.map((part) => (
              <CheckRow
                key={part.check.name}
                progress={part}
                partOf={check.parts?.of}
                isSmall={isSmall}
              />
            ))}
          </Parts>
        ) : null}
        {!isSmall && check.note && !isRunning ? <p className="ck-note">{check.note}</p> : null}
      </div>
      <span className="ck-r">{check.ms && !isRunning ? `${check.ms} ms` : ""}</span>
    </div>
  );
}

/** A long list scrolls inside its box and keeps the newest line in view. */
function Parts({
  isList,
  isRunning,
  count,
  children,
}: {
  isList: boolean;
  isRunning: boolean;
  count: number;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (isList && isRunning) ref.current?.scrollTo({ top: ref.current.scrollHeight });
  }, [isList, isRunning, count]);
  return (
    <div ref={ref} className={cn("ck-tree ck-sub", isList && "kids")}>
      {children}
    </div>
  );
}

const runningSummaries = {
  grade: "GRADE · checking…",
  incident: "Checking…",
  "sign-in": "Checking with Okta…",
  record: "Recording…",
};

/** The checks in one line: a quiet GRADE, or a pill with one bar per gateway check. */
export function CheckPill({ checks, step }: { checks: HopChecks; step: number | null }) {
  const { kind, items, summary } = checks;
  const visible = progressOf(items, step);
  const isRunning = step !== null;
  const worst = (["fail", "warn"] as const).find((result) =>
    items.some((item) => item.result === result),
  );
  const isQuiet = kind === "sign-in" && items.some((item) => item.result === "quiet");
  const mark = isRunning ? "run" : (worst ?? (isQuiet ? "quiet" : "ok"));

  if (kind !== "gateway" && kind !== "incident") {
    return (
      <span className={cn("ck-p", kind === "grade" && "ck-lt")}>
        <CheckMark result={mark} />
        {isRunning ? runningSummaries[kind] : summary}
      </span>
    );
  }
  return (
    <span className={cn("ck-p ck-dp", worst === "fail" && !isRunning && "ck-f")}>
      <CheckMark result={mark} />
      <span className="ck-tx">
        {isRunning ? `Checking ${visible.length} of ${items.length}…` : summary}
      </span>
      <span className="ck-bar">
        {items.map((item, index) => {
          const progress = visible[index];
          return (
            <i
              key={item.name}
              className={!progress ? "h" : progress.state === "running" ? "r" : item.result}
              title={item.name}
            />
          );
        })}
      </span>
    </span>
  );
}

export const checksTitle = (hop: FlowHop) =>
  ({
    gateway: "Gateway checks",
    incident: `Hop ${hop.n} · Checks`,
    "sign-in": "Okta sign-in",
    record: "The record",
    grade: `Hop ${hop.n} · GRADE`,
  })[hop.checks?.kind ?? "grade"];

/** How the checks ended, for the open card on the flow. */
export function checksOutcome({ items }: HopChecks, step: number | null) {
  if (step !== null) return { className: "run", text: "Checking…" };
  const failed = items.find((item) => item.result === "fail");
  if (failed) return { className: "r", text: `Failed · ${failed.name}` };
  const warned = items.find((item) => item.result === "warn");
  if (warned) return { className: "w", text: `Passed · ${warned.name} warning` };
  return { className: undefined, text: "Passed" };
}
