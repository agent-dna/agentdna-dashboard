"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type MouseEvent, useEffect, useEffectEvent, useRef, useState } from "react";

import { useOverlays } from "@/components/overlays/overlay-context";
import { useSave } from "@/components/overlays/use-save";
import { ProfileFact } from "@/components/report/profile-header";
import { Button, ButtonLink, IconButton } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Icon } from "@/components/ui/icon";
import type { ApprovalDetail, ApprovalRequest } from "@/lib/api/approvals";
import { decideRequest, editRequest } from "@/lib/api/actions";
import { formatCount } from "@/lib/format";
import { agentHref, approvalHref } from "@/lib/routes";

import { countRestrictions, descriptionOf, mentions } from "../_lib/policy";
import { type Draft, useApprovalChanges } from "./approval-changes";
import {
  type CursorStart,
  PolicyBox,
  type PolicyBoxHandle,
  type PolicyViewKey,
} from "./policy-box";
import {
  formatAgo,
  isLate,
  NoRestrictions,
  RequestDate,
  requestTypes,
  StatusBadge,
} from "./request-text";

/** These buttons appear where Save and Next were, so a double-click must not press them. */
const onSingleClick = (action: () => void) => (event: MouseEvent) => {
  if (event.detail <= 1) action();
};

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.matches("input, textarea, select");

/** One request: who made the agent, the facts, and its policy to approve, reject or edit. */
export function RequestView({ detail, now }: { detail: ApprovalDetail; now: number }) {
  const router = useRouter();
  const { toast } = useOverlays();
  const { drafts, setDraft, isJustDecided, markDecided, tab, setTab } = useApprovalChanges();
  const [save, isSaving] = useSave();
  const { request, queue, knownApps, canDecide } = detail;
  const { id, policy: text } = request;
  const draft = drafts[id];

  const [view, setView] = useState<PolicyViewKey>("read");
  const [cursor, setCursor] = useState<CursorStart | null>(null);
  const policyRef = useRef<PolicyBoxHandle>(null);

  const pending = queue.filter((item) => item.status === "pending");
  // The list's tab in its first order. A filter or another sort in the list isn't followed.
  const steps = queue
    .filter((item) => tab === "all" || item.status === tab)
    .toSorted((a, b) => a.requestedMinutesAgo - b.requestedMinutesAgo);
  const position = steps.findIndex((item) => item.id === id);

  const isDirty =
    draft !== undefined &&
    (draft.text !== text || draft.name.trim() !== request.name) &&
    draft.name.trim() !== "" &&
    draft.text.trim() !== "";

  const changeView = (next: PolicyViewKey) => {
    setView(next);
    setCursor(null);
  };
  const edit = (start: CursorStart) => {
    setDraft(id, {
      name: request.name,
      text: start === "end" ? `${text.trimEnd()}\n\n## Restricted\n\n- Do not ` : text,
    });
    setView("write");
    setCursor(start);
  };
  const cancel = () => {
    setDraft(id, undefined);
    changeView("read");
    if (isDirty)
      toast("Changes discarded", {
        undo: () => {
          setDraft(id, draft);
          changeView("write");
        },
      });
  };
  const saveDraft = (value: Draft) =>
    save(async () => {
      const problem = await editRequest({
        requestID: id,
        agentName: value.name,
        policy: value.text,
        requestInfo: request.info,
      });
      if (!problem) {
        setDraft(id, undefined);
        changeView("read");
      }
      return problem;
    }, "Changes saved");
  const decide = (status: "approved" | "rejected") =>
    save(
      async () => {
        const problem = await decideRequest(id, request.type, status);
        if (!problem) markDecided(id);
        return problem;
      },
      <>
        {request.name} {status} <span className="muted">· {request.createdBy} gets an email</span>
      </>,
    );
  const openNext = () => {
    const [next] = pending;
    setTab(next ? "pending" : "all");
    router.push(next ? approvalHref(next.id) : "/approvals");
  };

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.defaultPrevented || draft || isTyping(event.target)) return;
    event.preventDefault();
    router.push("/approvals");
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event);
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, []);

  const step = (by: 1 | -1) => {
    const target = steps[position + by];
    return {
      disabled: !target,
      onClick: () => {
        if (target) router.push(approvalHref(target.id));
      },
    };
  };

  return (
    <>
      <header className="header ag-dh">
        <Link className="crumb" href="/approvals">
          Approvals
        </Link>
        <Icon name="chevR" className="sep" />
        <b className="t">{request.name}</b>
        <div className="right">
          {position >= 0 && !draft ? (
            <>
              <span className="faint num">
                {position + 1} / {steps.length}
              </span>
              <IconButton icon="chevL" label="Previous request" variant="ghost" {...step(-1)} />
              <IconButton icon="chevR" label="Next request" variant="ghost" {...step(1)} />
            </>
          ) : null}
          {draft ? (
            <>
              <Button onClick={cancel}>Cancel</Button>
              <Button
                variant="primary"
                disabled={!isDirty || isSaving}
                onClick={() => saveDraft(draft)}
              >
                Save changes
              </Button>
            </>
          ) : request.status === "pending" ? (
            <>
              {request.canEdit ? (
                <Button icon="pen" onClick={() => edit("start")}>
                  Edit
                </Button>
              ) : null}
              {canDecide ? (
                <>
                  <Button
                    icon="ban"
                    variant="danger"
                    disabled={isSaving}
                    onClick={onSingleClick(() => decide("rejected"))}
                  >
                    Reject
                  </Button>
                  <Button
                    icon="check"
                    variant="primary"
                    disabled={isSaving}
                    onClick={onSingleClick(() => decide("approved"))}
                  >
                    Approve
                  </Button>
                </>
              ) : null}
            </>
          ) : (
            <>
              {request.isRunning ? (
                <ButtonLink icon="agentsBot" href={agentHref(request.agentId)}>
                  Open agent
                </ButtonLink>
              ) : null}
              {isJustDecided(id) ? (
                <Button
                  variant="primary"
                  icon={pending.length ? "arrow" : undefined}
                  onClick={openNext}
                >
                  {pending.length ? "Next request" : "Back to the list"}
                </Button>
              ) : null}
            </>
          )}
        </div>
      </header>
      <div className="ag-page fs-page">
        <RequestHeader
          request={request}
          draft={draft}
          now={now}
          knownApps={knownApps}
          onNameChange={(name) => draft && setDraft(id, { ...draft, name })}
          onShowRestrictions={() => policyRef.current?.showRestrictions()}
        />
        <PolicyBox
          ref={policyRef}
          request={request}
          draft={draft}
          knownApps={knownApps}
          view={view}
          onViewChange={changeView}
          cursor={cursor}
          onDraftChange={(value) =>
            setDraft(id, { name: draft?.name ?? request.name, text: value })
          }
          onAddRestrictions={request.canEdit ? () => edit("end") : undefined}
        />
      </div>
    </>
  );
}

/** `ProfileHeader`'s markup, with a name that can be edited and the policy icon on the summary. */
function RequestHeader({
  request,
  draft,
  now,
  knownApps,
  onNameChange,
  onShowRestrictions,
}: {
  request: ApprovalRequest;
  draft: Draft | undefined;
  now: number;
  knownApps: readonly string[];
  onNameChange: (name: string) => void;
  onShowRestrictions: () => void;
}) {
  const text = request.policy;
  const summary = descriptionOf(text) || request.info || "No description in the policy";
  const restrictions = countRestrictions(text);
  const apps = knownApps.filter((app) => mentions(text, app));

  return (
    <section className="prf-top grid-cols-1">
      <div className="prf-id">
        <span className="tile lg">
          <Icon name="agentsBot" />
        </span>
        <div className="who">
          <div className="nm">
            {draft ? (
              <input
                id="apvName"
                aria-label="Agent name"
                maxLength={60}
                value={draft.name}
                onChange={(event) => onNameChange(event.target.value)}
              />
            ) : (
              <h2>{request.name}</h2>
            )}
            <StatusBadge status={request.status} />
          </div>
          <p>
            Requested by {request.createdBy} · {requestTypes[request.type]}
          </p>
        </div>
      </div>
      <div className={`prf-card ${request.status}`}>
        <p title={summary}>
          <Icon name="policy" />
          <b>Summary</b>
          <span>{summary}</span>
        </p>
        <dl>
          <ProfileFact
            icon="clock"
            label="Requested"
            value={
              <span className={isLate(request) ? "red" : undefined}>
                {formatAgo(request.requestedMinutesAgo)}
              </span>
            }
            detail={<RequestDate minutesAgo={request.requestedMinutesAgo} now={now} />}
          />
          <ProfileFact
            icon="ban"
            label="Restrictions"
            value={
              restrictions ? (
                <button
                  type="button"
                  className="apv-go"
                  title="Go to the restrictions"
                  onClick={onShowRestrictions}
                >
                  {formatCount(restrictions, "rule")}
                </button>
              ) : (
                <NoRestrictions label="None" />
              )
            }
            detail={restrictions ? "What it must not do" : "Nothing is forbidden"}
          />
          <ProfileFact
            icon="app"
            label="Apps"
            value={apps.length ? formatCount(apps.length, "app") : "None"}
            detail={apps.length ? apps.join(", ") : "The policy names no apps"}
            tip={apps.length ? `Apps: ${apps.join(" · ")}` : undefined}
          />
          <ProfileFact
            icon="hash"
            label="Request ID"
            value={<ShortId id={request.id} what="Request ID" />}
          />
          {request.agentId ? (
            <ProfileFact
              icon="agentsBot"
              label="Agent ID"
              value={<ShortId id={request.agentId} what="Agent ID" />}
            />
          ) : null}
        </dl>
      </div>
    </section>
  );
}

/** "bafyb.....r4tabc". Pointing at it shows the whole ID, and the button copies it. */
function ShortId({ id, what }: { id: string; what: string }) {
  return (
    <>
      <span className="mono" title={id}>
        {id.length > 16 ? `${id.slice(0, 5)}.....${id.slice(-6)}` : id}
      </span>
      <CopyButton value={id} what={what} />
    </>
  );
}
