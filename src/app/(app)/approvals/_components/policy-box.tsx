"use client";

import {
  type DragEvent,
  type ReactNode,
  type Ref,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";

import { useOverlays } from "@/components/overlays/overlay-context";
import { AppLogo } from "@/components/ui/app-logo";
import { Button, IconButton } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icon";
import { Segmented } from "@/components/ui/segmented";
import type { ApprovalRequest } from "@/lib/api/approvals";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

import {
  blockKey,
  countRestrictions,
  diffLines,
  findMention,
  isRestriction,
  mentions,
  parsePolicy,
  type Policy,
  summarizeDiff,
} from "../_lib/policy";
import type { Draft } from "./approval-changes";
import { PolicyDiff, PolicyDocument } from "./policy-document";

export type PolicyViewKey = "read" | "markdown" | "write" | "changes";
/** Where the cursor goes when editing starts. */
export type CursorStart = "start" | "end";

export type PolicyBoxHandle = { showRestrictions: () => void };

type PolicyBoxProps = {
  ref: Ref<PolicyBoxHandle>;
  request: ApprovalRequest;
  draft: Draft | undefined;
  knownApps: readonly string[];
  view: PolicyViewKey;
  onViewChange: (view: PolicyViewKey) => void;
  cursor: CursorStart | null;
  onDraftChange: (text: string) => void;
  /** Left out when the person can't edit the request. */
  onAddRestrictions?: () => void;
};

const readViews = [
  { value: "read", label: "Readable" },
  { value: "markdown", label: "Markdown" },
] as const;
const draftViews = [
  { value: "write", label: "Write" },
  { value: "read", label: "Preview" },
  { value: "changes", label: "Changes" },
] as const;

/** Pixels under the top of the window where a heading counts as being read. */
const READING_LINE = 140;

/** The policy: read it, see its Markdown or what changed, or edit it. */
export function PolicyBox({
  ref,
  request,
  draft,
  knownApps,
  view: wantedView,
  onViewChange,
  cursor,
  onDraftChange,
  onAddRestrictions,
}: PolicyBoxProps) {
  const { toast } = useOverlays();
  const saved = request.policy;
  const text = draft?.text ?? saved;
  const before = draft ? saved : undefined;
  const views: readonly { value: PolicyViewKey; label: string }[] = draft ? draftViews : readViews;
  const view = views.some(({ value }) => value === wantedView)
    ? wantedView
    : draft
      ? "write"
      : "read";

  const policy = useMemo(() => parsePolicy(text), [text]);
  const diff = useMemo(() => (before === undefined ? [] : diffLines(before, text)), [before, text]);

  const parts = useRef(new Map<string, HTMLElement>());
  const register = (key: string, element: HTMLElement | null) => {
    if (element) parts.current.set(key, element);
    else parts.current.delete(key);
  };
  const sections = useSections(policy, parts);

  useImperativeHandle(ref, () => ({
    showRestrictions: () => {
      flushSync(() => onViewChange("read"));
      const index = policy.blocks.findIndex(
        (block) => block.kind === "heading" && isRestriction(block.text),
      );
      if (index >= 0) sections.goTo(blockKey(index));
    },
  }));

  const showMention = (app: string) => {
    const key = findMention(policy, app);
    const part = key === undefined ? undefined : parts.current.get(key);
    part?.scrollIntoView({ behavior: "smooth", block: "center" });
    part?.animate(
      [{ background: "rgba(27, 27, 31, .12)" }, { background: "rgba(27, 27, 31, 0)" }],
      {
        duration: 1600,
        easing: "ease-out",
      },
    );
  };

  const copy = () =>
    navigator.clipboard.writeText(saved).then(
      () => toast("Policy copied"),
      () => toast("Couldn’t copy. Your browser blocked it."),
    );

  const download = () => {
    const url = URL.createObjectURL(new Blob([saved], { type: "text/markdown" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${request.name.toLowerCase().replace(/\W+/g, "-")}-policy.md`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const loadFile = async (file: File | undefined) => {
    if (!file) return;
    if (!/\.(md|txt)$/i.test(file.name)) return toast("Choose a .md or .txt file");
    const previous = text;
    onDraftChange(await file.text());
    toast(
      <>
        {file.name} loaded <span className="muted">· nothing is saved yet</span>
      </>,
      { undo: () => onDraftChange(previous) },
    );
  };

  let side: ReactNode = null;
  if (view === "read")
    side = (
      <SectionList
        sections={sections}
        apps={knownApps.filter((app) => mentions(text, app))}
        onApp={showMention}
      />
    );
  else if (view === "write")
    side = (
      <nav className="apv-toc" aria-label="Edit">
        <p>Replace with a file</p>
        <FileDrop onFile={(file) => void loadFile(file)} />
        <p>Your changes</p>
        <span aria-live="polite">{summarizeDiff(diff)}</span>
      </nav>
    );

  return (
    <section className="ag-box apv-pol">
      <div className="bh">
        <b>Policy</b>
        <span className="faint">{formatNumber(text.length)} characters</span>
        <span className="sp" />
        <Segmented label="View" options={views} value={view} onChange={onViewChange} />
        {draft ? null : (
          <>
            <IconButton icon="copy" label="Copy policy" title="Copy" onClick={() => void copy()} />
            <IconButton
              icon="download"
              label="Download policy"
              title="Download"
              onClick={download}
            />
          </>
        )}
      </div>
      {draft ? null : <Notices request={request} onAddRestrictions={onAddRestrictions} />}
      <div className={cn("apv-body", !side && "wide")}>
        {side}
        <div className="apv-main">
          {view === "write" ? (
            <PolicyEditor text={text} cursor={cursor} onChange={onDraftChange} />
          ) : view === "read" ? (
            <PolicyDocument policy={policy} register={register} />
          ) : view === "markdown" ? (
            <pre className="apv-md">{text}</pre>
          ) : before === text ? (
            <p className="apv-same">No changes yet.</p>
          ) : (
            <PolicyDiff lines={diff} />
          )}
        </div>
      </div>
    </section>
  );
}

type Sections = {
  list: { key: string; text: string }[];
  current: string | undefined;
  goTo: (key: string) => void;
};

/** The policy's main headings, and which one is being read. */
function useSections(policy: Policy, parts: { current: Map<string, HTMLElement> }): Sections {
  const list = useMemo(() => {
    const headings = policy.blocks.flatMap((block, index) =>
      block.kind === "heading" ? [{ key: blockKey(index), ...block }] : [],
    );
    const top = Math.min(...headings.filter((h) => h.level > 1).map((h) => h.level));
    return headings.filter((h) => h.level === top).map(({ key, text }) => ({ key, text }));
  }, [policy]);

  const [reached, setReached] = useState<string>();
  /** The section just picked stays marked while the page scrolls to it, until the person scrolls. */
  const goal = useRef<string | null>(null);

  useEffect(() => {
    const onScroll = () => {
      if (goal.current) return;
      const page = document.documentElement;
      const isAtEnd = window.scrollY + window.innerHeight > page.scrollHeight - 4;
      const line = isAtEnd ? window.innerHeight - 80 : READING_LINE;
      const above = list.filter(({ key }) => {
        const heading = parts.current.get(key);
        return heading !== undefined && heading.getBoundingClientRect().top < line;
      });
      setReached(above.at(-1)?.key);
    };
    const forgetGoal = () => {
      goal.current = null;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    for (const type of ["wheel", "touchmove", "keydown"] as const)
      window.addEventListener(type, forgetGoal, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      for (const type of ["wheel", "touchmove", "keydown"] as const)
        window.removeEventListener(type, forgetGoal);
    };
  }, [list, parts]);

  return {
    list,
    current: list.some(({ key }) => key === reached) ? reached : list[0]?.key,
    goTo: (key) => {
      goal.current = key;
      setReached(key);
      parts.current.get(key)?.scrollIntoView({ behavior: "smooth", block: "start" });
    },
  };
}

function SectionList({
  sections: { list, current, goTo },
  apps,
  onApp,
}: {
  sections: Sections;
  apps: readonly string[];
  onApp: (app: string) => void;
}) {
  const navRef = useRef<HTMLElement>(null);
  const currentRef = useRef<HTMLButtonElement>(null);

  // A long list scrolls on its own: keep the current section in view.
  useEffect(() => {
    const nav = navRef.current;
    const button = currentRef.current;
    if (!nav || !button) return;
    const top = button.offsetTop;
    if (top < nav.scrollTop + 24 || top + 28 > nav.scrollTop + nav.clientHeight)
      nav.scrollTop = top - nav.clientHeight / 2;
  }, [current]);

  return (
    <nav ref={navRef} className="apv-toc" aria-label="Sections">
      <p>In this policy</p>
      {list.length ? (
        list.map(({ key, text }) => (
          <button
            key={key}
            ref={key === current ? currentRef : undefined}
            type="button"
            title={text}
            aria-current={key === current}
            onClick={() => goTo(key)}
          >
            {text}
          </button>
        ))
      ) : (
        <span className="faint">No sections</span>
      )}
      {apps.length ? (
        <>
          <p>Apps it names</p>
          {apps.map((app) => (
            <button key={app} type="button" onClick={() => onApp(app)}>
              <AppLogo name={app} size={16} />
              {app}
            </button>
          ))}
        </>
      ) : null}
    </nav>
  );
}

function PolicyEditor({
  text,
  cursor,
  onChange,
}: {
  text: string;
  cursor: CursorStart | null;
  onChange: (text: string) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const field = ref.current;
    if (!field || !cursor) return;
    const position = cursor === "end" ? field.value.length : 0;
    field.focus({ preventScroll: true });
    field.setSelectionRange(position, position);
    field.scrollTop = cursor === "end" ? field.scrollHeight : 0;
  }, [cursor]);

  return (
    <textarea
      ref={ref}
      id="apvText"
      aria-label="Policy as Markdown"
      spellCheck={false}
      value={text}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

function FileDrop({ onFile }: { onFile: (file: File | undefined) => void }) {
  const [isOver, setIsOver] = useState(false);
  const onDrag = (event: DragEvent) => {
    event.preventDefault();
    setIsOver(event.type === "dragover");
  };
  return (
    <label
      className={cn("apv-file", isOver && "on")}
      onDragOver={onDrag}
      onDragLeave={onDrag}
      onDrop={(event) => {
        onDrag(event);
        onFile(event.dataTransfer.files[0]);
      }}
    >
      <Icon name="upload" />
      <span>
        <b>Choose a file</b> or drop it here
      </span>
      <em>.md or .txt</em>
      <input
        type="file"
        accept=".md,.txt,text/markdown,text/plain"
        onChange={(event) => {
          onFile(event.target.files?.[0]);
          // The same file can be picked again.
          event.target.value = "";
        }}
      />
    </label>
  );
}

function Notices({
  request: { name, status, policy, type, isRunning },
  onAddRestrictions,
}: {
  request: ApprovalRequest;
  onAddRestrictions?: () => void;
}) {
  if (type === "agent_access") return null;
  if (status === "rejected")
    return <Notice icon="ban" title="Rejected" text={`${name} can’t run.`} />;
  if (status === "approved")
    return (
      <Notice
        icon="check"
        title="Approved"
        text={
          isRunning
            ? "This is the policy as it was approved. The agent page shows the current one."
            : `${name} can run now, within this policy.`
        }
      />
    );
  if (countRestrictions(policy)) return null;
  return (
    <Notice
      icon="alert"
      title="This policy has no restrictions"
      text="Nothing in it says what the agent must not do."
    >
      {onAddRestrictions ? (
        <Button icon="plus" onClick={onAddRestrictions}>
          Add restrictions
        </Button>
      ) : null}
    </Notice>
  );
}

function Notice({
  icon,
  title,
  text,
  children,
}: {
  icon: IconName;
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <div className="nopol">
      <Icon name={icon} />
      <div>
        <b>{title}</b>
        <span>{text}</span>
      </div>
      {children}
    </div>
  );
}
