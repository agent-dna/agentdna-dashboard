"use client";

import { useEffect, useRef, useState } from "react";

import { PolicyDocument } from "@/app/(app)/approvals/_components/policy-document";
import { parsePolicy } from "@/app/(app)/approvals/_lib/policy";
import { useOverlays } from "@/components/overlays/overlay-context";
import { SidePanel } from "@/components/overlays/side-panel";
import { useSave } from "@/components/overlays/use-save";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Segmented } from "@/components/ui/segmented";
import { uploadAgentPolicy } from "@/lib/api/actions";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

import { formatStamp } from "./agent-model";
import { loadPolicyHistory, loadPolicyVersion, type PolicyUpload } from "./policy-actions";

const views = [
  { value: "read", label: "Readable" },
  { value: "markdown", label: "Markdown" },
] as const;

export type PolicyPanelProps = {
  agent: { id: string; name: string; policy: string };
  /** Admins can upload a policy. */
  canUpload: boolean;
  onClose: () => void;
};

type History = readonly PolicyUpload[] | "loading" | "failed";
/** An older version. `text` is `null` when it couldn't be loaded and `undefined` until it is. */
type Version = PolicyUpload & { text?: string | null };

/** Side panel with an agent's policy, its older versions, and a way to upload a new one. */
export function PolicyPanel({ agent, canUpload, onClose }: PolicyPanelProps) {
  const { toast } = useOverlays();
  const [view, setView] = useState<(typeof views)[number]["value"]>("read");
  const [history, setHistory] = useState<History>("loading");
  /** `null`: the current policy. */
  const [older, setOlder] = useState<Version | null>(null);
  const wanted = useRef<string | null>(null);

  // Loaded here and not with the page: it comes from the blockchain node, which can be slow.
  useEffect(() => {
    let isCurrent = true;
    loadPolicyHistory(agent.id)
      .catch(() => null)
      .then((uploads) => {
        if (isCurrent) setHistory(uploads ?? "failed");
      });
    return () => {
      isCurrent = false;
    };
  }, [agent.id, agent.policy]);

  const uploads = typeof history === "string" ? [] : history;
  const open = async (upload: PolicyUpload, index: number) => {
    wanted.current = index === 0 ? null : upload.id;
    setOlder(index === 0 ? null : upload);
    if (index === 0) return;
    const text = await loadPolicyVersion(agent.id, upload.id).catch(() => null);
    if (wanted.current === upload.id) setOlder({ ...upload, text });
  };

  const text = older ? older.text : agent.policy;
  const uploadedAt = (older ?? uploads[0])?.uploadedAt;

  const copy = (policy: string) =>
    navigator.clipboard.writeText(policy).then(
      () => toast("Policy copied"),
      () => toast("Couldn’t copy. Your browser blocked it."),
    );
  const download = (policy: string) => {
    const url = URL.createObjectURL(new Blob([policy], { type: "text/markdown" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${agent.name}.md`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const upload = canUpload ? (
    <UploadButton
      agent={agent}
      label={agent.policy ? "Upload new version" : "Upload policy"}
      onUploaded={onClose}
    />
  ) : null;

  return (
    <SidePanel
      label="Policy"
      title={`Policy · ${agent.name}`}
      subtitle={
        uploadedAt
          ? `Uploaded ${formatStamp(uploadedAt)} UTC`
          : agent.policy
            ? "Current policy"
            : "No policy uploaded"
      }
      onClose={onClose}
      footer={
        <>
          {text ? (
            <>
              <Button icon="copy" onClick={() => copy(text)}>
                Copy
              </Button>
              <Button icon="download" onClick={() => download(text)}>
                Download
              </Button>
            </>
          ) : (
            <Button onClick={onClose}>Close</Button>
          )}
          <span className="sp" />
          {upload}
        </>
      }
    >
      {older ? (
        <div className="oldv">
          <Icon name="clock" />
          <span>You’re viewing an older version.</span>
          <button type="button" className="link" onClick={() => setOlder(null)}>
            View current
          </button>
        </div>
      ) : null}
      {text ? (
        <>
          <div className="dtools">
            <Segmented label="View" options={views} value={view} onChange={setView} />
            <span className="faint">{formatNumber(text.length)} chars</span>
          </div>
          {view === "markdown" ? (
            <pre className="md">{text}</pre>
          ) : (
            <div className="box pbody">
              <PolicyDocument policy={parsePolicy(text)} register={noRegister} />
            </div>
          )}
        </>
      ) : older ? (
        <p className="faint" role="status">
          {text === undefined ? "Loading this version…" : "This version couldn’t be loaded."}
        </p>
      ) : (
        <div className="nopol box">
          <Icon name="alert" />
          <div>
            <b>Nothing restricts this agent</b>
            <span>
              {canUpload
                ? "Upload a .md or .txt policy with Allowed and Restricted sections."
                : "An admin can upload a policy for it."}
            </span>
          </div>
        </div>
      )}
      <section>
        <div className="sh">
          <b>Versions</b>
          {uploads.length ? <span className="faint">{uploads.length}</span> : null}
        </div>
        {uploads.length ? (
          <ol className="hist">
            {uploads.map((version, index) => {
              const isShown = older ? older.id === version.id : index === 0;
              return (
                <li key={version.id}>
                  <button
                    type="button"
                    className={cn("hv", isShown && "on")}
                    aria-current={isShown || undefined}
                    onClick={() => open(version, index)}
                  >
                    <i className={index === 0 ? "cur" : undefined} />
                    <span className="ct">
                      <b>
                        {formatStamp(version.uploadedAt)}
                        {index === 0 ? <span className="tag">Current</span> : null}
                      </b>
                      <em className="mono">{version.id}</em>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="faint" role="status">
            {history === "loading"
              ? "Loading…"
              : history === "failed"
                ? "The history isn’t available right now."
                : "No versions recorded."}
          </p>
        )}
      </section>
    </SidePanel>
  );
}

const noRegister = () => {};

function UploadButton({
  agent,
  label,
  onUploaded,
}: {
  agent: PolicyPanelProps["agent"];
  label: string;
  onUploaded: () => void;
}) {
  const [save, isSaving] = useSave();
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        hidden
        accept=".md,.txt"
        aria-label="Policy file"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          save(async () => {
            const problem = await uploadAgentPolicy(agent.id, file);
            if (!problem) onUploaded();
            return problem;
          }, `Policy of ${agent.name} uploaded`);
        }}
      />
      <Button
        variant="primary"
        icon="upload"
        disabled={isSaving}
        onClick={() => inputRef.current?.click()}
      >
        {isSaving ? "Uploading…" : label}
      </Button>
    </>
  );
}
