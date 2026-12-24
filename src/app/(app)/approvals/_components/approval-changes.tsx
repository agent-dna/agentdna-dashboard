"use client";

import { createContext, type ReactNode, useContext, useMemo, useRef, useState } from "react";

import type { ApprovalStatus } from "@/lib/api/approvals";

export type ApprovalsTab = ApprovalStatus | "all";

/** The agent name and policy while someone edits them. */
export type Draft = { name: string; text: string };

type ApprovalChanges = {
  /** Unsaved edits, by request. */
  drafts: Readonly<Record<string, Draft | undefined>>;
  setDraft: (id: string, draft: Draft | undefined) => void;
  /** Decided since the page was opened: its page then offers the next request. */
  isJustDecided: (id: string) => boolean;
  markDecided: (id: string) => void;
  /** The list's tab. Request pages step through the same tab. */
  tab: ApprovalsTab;
  setTab: (tab: ApprovalsTab) => void;
  /** Remembers the opened row, so the list can focus it again on the way back. */
  markOpened: (id: string) => void;
  /** `true` once, for the row that was opened last. */
  takeOpened: (id: string) => boolean;
};

const ApprovalChangesContext = createContext<ApprovalChanges | null>(null);

export function useApprovalChanges() {
  const value = useContext(ApprovalChangesContext);
  if (!value) throw new Error("useApprovalChanges must be used inside <ApprovalChangesProvider>");
  return value;
}

/** What the list and the request pages share, and what isn't saved in the API. */
export function ApprovalChangesProvider({ children }: { children: ReactNode }) {
  const [drafts, setDrafts] = useState<ApprovalChanges["drafts"]>({});
  const [decided, setDecided] = useState<ReadonlySet<string>>(new Set());
  const [tab, setTab] = useState<ApprovalsTab>("pending");
  const opened = useRef<string | null>(null);

  const value = useMemo<ApprovalChanges>(
    () => ({
      drafts,
      setDraft: (id, draft) => setDrafts((current) => ({ ...current, [id]: draft })),
      isJustDecided: (id) => decided.has(id),
      markDecided: (id) => setDecided((current) => new Set([...current, id])),
      tab,
      setTab,
      markOpened: (id) => {
        opened.current = id;
      },
      takeOpened: (id) => {
        if (opened.current !== id) return false;
        opened.current = null;
        return true;
      },
    }),
    [drafts, decided, tab],
  );

  return <ApprovalChangesContext value={value}>{children}</ApprovalChangesContext>;
}
