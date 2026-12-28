"use client";

import { type Ref, useState } from "react";

import { useOverlays } from "@/components/overlays/overlay-context";
import { AssetIcon } from "@/components/ui/asset-icon";
import { shortenId } from "@/lib/format";
import type { FlowHop, Notice } from "@/lib/intent-page/flow";
import { cn } from "@/lib/utils";

import { CheckPill, CheckTree } from "./checks";

/** A point in the run, as text in the viewer's time zone. */
export type TimeText = { date: string; clock: string };

export type HopDetailsProps = {
  hop: FlowHop;
  /** How far the checks have played. */
  step: number | null;
  /** When the hop happened. */
  time: TimeText;
  formatTime: (iso: string) => TimeText;
  onOpenHop: (hop: number) => void;
  treeRef: Ref<HTMLDivElement>;
};

/** The open hop in the list: its checks, credential, message and raw data. */
export function HopDetails({ hop, step, time, formatTime, onOpenHop, treeRef }: HopDetailsProps) {
  const [format, setFormat] = useState<"read" | "json">("read");
  const { checks, notice } = hop;

  return (
    <section className="in-pan in-hx" aria-label={`Hop ${hop.n}`}>
      <div className="pb">
        <div className="ttl">
          <p className="i-meta">
            {time.date}, {time.clock} · {hop.method}
          </p>
          <div className="i-tags">
            {hop.tags.map((tag) => (
              <span key={tag.text} className="i-pill">
                <AssetIcon name={tag.icon} size={12} />
                {tag.text}
              </span>
            ))}
          </div>
        </div>
        {notice ? <NoticeBox notice={notice} onOpenHop={onOpenHop} /> : null}

        {checks ? (
          <div className="i-sec ck-sec">
            <div className="shr">
              <p className="i-sh">
                {
                  {
                    gateway: "Gateway checks",
                    incident: "Checks on this hop",
                    "sign-in": "Okta sign-in",
                    record: "The record",
                    grade: "Check on this hop",
                  }[checks.kind]
                }
              </p>
              {checks.kind === "gateway" ? <CheckPill checks={checks} step={step} /> : null}
            </div>
            <CheckTree ref={treeRef} checks={checks} step={step} />
          </div>
        ) : null}

        <div className="i-sec">
          <p className="i-sh">Credential</p>
          <Credential hop={hop} formatTime={formatTime} />
        </div>

        <div className="i-sec">
          <div className="shr">
            <p className="i-sh">Message</p>
            <div className="seg2" role="group" aria-label="Message format">
              {(["read", "json"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  className={format === value ? "on" : undefined}
                  aria-pressed={format === value}
                  onClick={() => setFormat(value)}
                >
                  {value === "read" ? "Readable" : "JSON"}
                </button>
              ))}
            </div>
          </div>
          {format === "json" ? (
            <pre className="js">{hop.json}</pre>
          ) : (
            <>
              <p className="i-kv">
                <span>Call</span>
                <span className="wrap-anywhere">{hop.call}</span>
              </p>
              <p className="q wrap-anywhere">{hop.body}</p>
            </>
          )}
        </div>

        <RawData hop={hop} />
      </div>
    </section>
  );
}

function NoticeBox({ notice, onOpenHop }: { notice: Notice; onOpenHop: (hop: number) => void }) {
  const { tone, title, text, hop } = notice;
  return (
    <div className={cn("i-inc", tone === "warning" && "wbox")}>
      <p className="ih">
        <AssetIcon name={tone === "warning" ? "alert12-amber" : "shieldx-red"} size={14} />
        {title}
      </p>
      <p className="i-it wrap-anywhere">{text}</p>
      {hop === undefined ? null : (
        <button type="button" className="op" onClick={() => onOpenHop(hop)}>
          Open hop {hop}
          <AssetIcon name="arrow-dark" size={12} />
        </button>
      )}
    </div>
  );
}

function Credential({ hop, formatTime }: Pick<HopDetailsProps, "hop" | "formatTime">) {
  if (hop.credentialParts.length === 0) {
    return (
      <div className="leg">
        <p className="nt">No credential was presented on this hop.</p>
      </div>
    );
  }
  return hop.credentialParts.map((part, index) => (
    <div key={index} className="leg">
      <div className="lh gap-2">
        <span className="min-w-0">
          <em>{index + 1}</em>
          <b className="truncate" title={part.title}>
            {part.title}
          </b>
        </span>
        <b className={toneClass(part.outcome.tone)}>{part.outcome.text}</b>
      </div>
      {part.facts.map((fact) => {
        const time = fact.isTime ? formatTime(fact.value) : undefined;
        return (
          <p key={fact.label}>
            <span>{fact.label}</span>
            <span className="min-w-0 wrap-anywhere">
              {time ? `${time.date}, ${time.clock}` : fact.value}
            </span>
          </p>
        );
      })}
      {part.note ? <p className="nt">{part.note}</p> : null}
    </div>
  ));
}

export const toneClass = (tone: "red" | "mute" | undefined) => (tone === "red" ? "i-red" : tone);

function RawData({ hop }: { hop: FlowHop }) {
  const { toast } = useOverlays();
  const [isOpen, setIsOpen] = useState(false);
  const copy = (value: string, message: string) =>
    navigator.clipboard.writeText(value).then(
      () => toast(message),
      () => toast("Couldn’t copy. Your browser blocked it."),
    );

  return (
    <div className={cn("raw relative", isOpen && "open")}>
      <button
        type="button"
        className="rh"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        <AssetIcon name="code" size={13} />
        <b>Metadata and raw data</b>
        <span>{isOpen ? "" : "ID, run, hash, JSON"}</span>
        <i />
        <AssetIcon name={isOpen ? "cd-red" : "cr"} size={13} />
      </button>
      {isOpen ? (
        <>
          {hop.raw ? (
            // Next to the header button, not inside it: buttons can't be nested.
            <span className="rh absolute top-0 right-6 !w-auto">
              <button
                type="button"
                className="i-cp"
                onClick={() => copy(hop.raw, "Raw data copied")}
              >
                <AssetIcon name="copy" size={12} />
                Copy JSON
              </button>
            </span>
          ) : null}
          <div className="md">
            <MetaRow label="Interaction ID" value={hop.id} onCopy={() => copy(hop.id, "Copied")} />
            {hop.run ? <MetaRow label="Run" value={hop.run} /> : null}
            {hop.hash ? (
              <MetaRow
                label="Hash"
                value={shortenId(hop.hash)}
                onCopy={() => copy(hop.hash, "Copied")}
              />
            ) : null}
          </div>
          {hop.raw ? <pre className="max-h-[420px] overflow-auto">{hop.raw}</pre> : null}
        </>
      ) : null}
    </div>
  );
}

function MetaRow({ label, value, onCopy }: { label: string; value: string; onCopy?: () => void }) {
  return (
    <p className="i-kv">
      <span>{label}</span>
      <span className="i-mono wrap-anywhere">
        {value}
        {onCopy ? (
          <button type="button" aria-label={`Copy ${label.toLowerCase()}`} onClick={onCopy}>
            <AssetIcon name="copy" size={12} />
          </button>
        ) : null}
      </span>
    </p>
  );
}
