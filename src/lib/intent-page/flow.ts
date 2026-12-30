import type { AssetIconName } from "@/components/ui/asset-icon";

/*
 * What the intent page draws. `from-api.ts` makes it from the API's response.
 * Optional fields are things the API doesn't send yet: the page leaves them out when they are missing.
 */

/** `quiet`: a warning that never stops a call. `skip`: not run, an earlier check stopped the call. */
export type CheckResult = "ok" | "fail" | "warn" | "quiet" | "skip";

export type Check = {
  name: string;
  detail?: string;
  /** The result in a word or two, for the small panel on the flow. */
  short?: string;
  /** The key or ID the check looked at. */
  code?: string;
  result: CheckResult;
  ms?: number;
  note?: string;
  /** What the check goes through one by one: envelopes it opens, or hops it records. */
  parts?: { of: "envelope" | "hop"; items: readonly Check[] };
};

/** `grade`: only the last envelope. `gateway`: all five checks. `incident`: the one that failed too. */
export type HopChecks = {
  kind: "grade" | "gateway" | "incident" | "sign-in" | "record";
  /** One line for the list of hops. */
  summary: string;
  items: readonly Check[];
};

export type HopStatus = "ok" | "warning" | "rejected" | "incident";
export type Tone = "red" | "mute";
/** `isTime`: `value` is an ISO time, to show in the viewer's time zone. */
export type Fact = { label: string; value: string; isTime?: boolean };
export type Outcome = { text: string; tone?: Tone };
export type Notice = {
  tone: "incident" | "warning";
  title: string;
  text: string;
  /** Adds a button that opens this hop. */
  hop?: number;
};

export type FlowHop = {
  /** Its place in the run, from 1. */
  n: number;
  id: string;
  /** Seconds since the start. */
  seconds: number;
  kind: "prompt" | "sign-in" | "call" | "check" | "record";
  status: HopStatus;
  title: string;
  description: string;
  /** What went wrong, e.g. "drift deny". Empty when nothing did. */
  issue: string;
  /** Node keys. `nodes` are all the nodes it touches; `host` is the one whose checks it runs. */
  from?: string;
  to?: string;
  nodes: readonly string[];
  /** The node between `from` and `to` that has no hop of its own. */
  via?: string;
  /** With `via`: the parts of the way, as names. */
  legs?: readonly { from: string; to: string }[];
  host: string;
  edges: readonly string[];
  /** Label on the flow while this is the current hop. */
  label: { n: string; text: string } | null;
  method: string;
  call: string;
  body: string;
  json: string;
  /** Whether the credential itself was fine. Missing when none was sent. */
  credential?: "ok" | "bad";
  /** The credential in a few words, on the sender's card. */
  credentialChip?: { text: string; title?: string };
  /** It was sent on to an app with a credential. */
  isForwarded?: boolean;
  /** "Credential info" in the list. Empty: no button. */
  credentialLines: readonly (Fact & { outcome: Outcome })[];
  credentialParts: readonly {
    title: string;
    outcome: Outcome;
    facts: readonly Fact[];
    note?: string;
  }[];
  tags: readonly { icon: AssetIconName; text: string }[];
  notice?: Notice;
  checks?: HopChecks;
  run: string;
  hash: string;
  raw: string;
};

export type FlowNode = {
  kind: "person" | "sign-in" | "record" | "agent" | "gateway" | "app";
  x: number;
  y: number;
  icon: AssetIconName;
  /** App whose logo replaces the icon. */
  logo?: string;
  name: string;
  subtitle: string;
  /** The subtitle is a host. */
  isHost?: boolean;
  isVerified?: boolean;
  /** LHI of the agent → app pair, out of 10. */
  lhi?: { score: number; agent: string };
  /** Reached with a credential: draws a key under it. */
  hasKey?: boolean;
};

export type FlowEdge = {
  line: string;
  arrow: string;
  labelX: number;
  labelY: number;
  /** `red`: a stopped call. `dashed`: the way it never went. */
  tone?: "red" | "dashed";
};

export type IntentFlow = {
  id: string;
  result: "blocked" | "warning" | "successful";
  statusLabel: string;
  startedAt: string;
  /** Length of the run in seconds, at least 1. */
  duration: number;
  prompt: string;
  owner: { name: string; isVerified?: boolean };
  isReviewed: boolean;
  notice: (Notice & { hop: number }) | null;
  warnings: { count: number; hop: number } | null;
  agents: readonly string[];
  apps: readonly string[];
  resources: readonly { icon: AssetIconName; name: string; detail: string; trust: string }[];
  /** The person's sign-in. Missing: unknown. */
  signIn?: { isVerified: boolean };
  nodes: Readonly<Record<string, FlowNode>>;
  edges: Readonly<Record<string, FlowEdge>>;
  /** The app a stopped call was headed for, and where to say so. */
  stopped?: {
    node: string;
    hop: number;
    label: string;
    labelAt: { x: number; y: number };
    markerAt: { x: number; y: number };
  };
  hops: readonly FlowHop[];
  /** The hop to show first: the incident, the warning, or the last one. */
  mainHop: number;
};

export const CARD = { width: 292, height: 80 };

/** Number of steps a hop's checks play in: each check, and each of its parts. */
export const countSteps = (items: readonly Check[]) =>
  items.reduce((sum, item) => sum + 1 + (item.parts?.items.length ?? 0), 0);

export type CheckProgress = {
  check: Check;
  state: "running" | "done";
  /** It just appeared. */
  isNew: boolean;
  parts: readonly CheckProgress[];
};

/** The checks visible at `step` of their playback, in order. `null`: they are all done. */
export function progressOf(items: readonly Check[], step: number | null): CheckProgress[] {
  const now = step ?? Number.POSITIVE_INFINITY;
  let next = 0;
  return items.flatMap((check) => {
    const start = next;
    const parts = check.parts?.items ?? [];
    next += 1 + parts.length;
    if (now < start) return [];
    return [
      {
        check,
        state: now < next ? "running" : "done",
        isNew: now === start,
        parts: parts.flatMap((part, index): CheckProgress[] => {
          const at = start + 1 + index;
          if (now < at) return [];
          return [
            {
              check: part,
              state: now === at ? "running" : "done",
              isNew: now === at,
              parts: [],
            },
          ];
        }),
      },
    ];
  });
}

/** An app that receives no hop of its own, like the MCP in front of the gateway, runs no checks. */
export const runsChecks = (flow: IntentFlow, node: string) =>
  flow.nodes[node]?.kind !== "app" || flow.hops.some((hop) => hop.host === node);

export const isProblem = (hop: FlowHop) => hop.status === "rejected" || hop.status === "incident";
