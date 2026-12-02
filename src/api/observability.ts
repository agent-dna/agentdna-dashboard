import { apiRequest } from "./client";

/**
 * Observability · Interaction plane endpoints (middleware `/observability-*`).
 * Contract: docs/observability-api.md §4, with the agent-peer flow in §9 and the app-first flow in §10.
 */

export type ObsRange = "24h" | "7d" | "30d" | "all";
export type ObsStatus = "all" | "risk" | "flagged";
export type ObsOutcome = "allowed" | "elevated" | "flagged";
export type ObsWallResult = "pass" | "fail" | "review" | "not_tracked";

export interface ObsWallStats {
  checks: number;
  pass: number;
  fail: number;
  passRate: number;
}

export interface ObsSummary {
  range: ObsRange;
  identities: number;
  agents: number;
  apps: number;
  toolInteractions: number;
  gates: {
    gate1Coca: ObsWallStats;
    gate2Coca: ObsWallStats;
    gate2Cbac: (ObsWallStats & { review: number }) | null;
    gate2Whitelist: ObsWallStats;
  };
}

export interface ObsGateEdge {
  from: string;
  to: string;
  count: number;
  allowed: number;
  elevated: number;
  flagged: number;
  outcome: ObsOutcome;
  lastAt: string;
  policies: string[];
  /** Agent → app edges only. */
  walls?: {
    coca: { pass: number; fail: number };
    cbac: { pass: number; fail: number; review: number } | null;
    whitelist: { pass: number; fail: number };
  };
}

export interface ObsGraph {
  agents: { agentDID: string; agentName: string; handle: string; usersCount: number; revoked: boolean }[];
  apps: { appDID: string; appName: string; operation: string }[];
  agentAppEdges: ObsGateEdge[];
}

export interface ObsUser {
  userDID: string;
  userName: string;
  email: string;
  subtitle: string;
  kind: "human" | "service";
  signed: boolean;
  lastActiveAt: string;
  agentEdges: ObsGateEdge[];
}

interface Paged {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ObsUsersPage extends Paged {
  usersList: ObsUser[];
}

/**
 * Who a user-scoped call is about. With `email` the server covers every DID registered under it
 * (docs/observability-api.md §4.7); without it, just `userDID`. An older backend ignores `email`.
 */
export interface ObsUserRef {
  userDID: string;
  email?: string;
}

/** Added to a user-scoped response only when `email` was sent. */
interface ObsByEmail {
  /** The email as stored. */
  email?: string;
  /** Every DID the email resolved to. */
  userDIDs?: string[];
}

export interface ObsUserFlow extends ObsByEmail {
  /** With `email`, the person's most recently active DID: normally the card's, but not guaranteed. */
  userDID: string;
  /** With `email`, one edge per agent across all the person's DIDs. */
  agentEdges: ObsGateEdge[];
  agentAppEdges: ObsGateEdge[];
  /** Every agent that took part in this user's intents, not only the ones the user messaged directly. */
  involvedAgents?: { agentDID: string; count: number; intentsCount: number; outcome: ObsOutcome }[];
}

/** Interaction (hop) counts behind a line on the plane. */
export interface ObsHopRollup {
  count: number;
  allowed: number;
  elevated: number;
  flagged: number;
  outcome: ObsOutcome;
  lastAt: string;
  policies: string[];
}

/** An agent that took part in the same intents as the picked agent. */
export interface ObsPeer extends ObsHopRollup {
  agentDID: string;
  agentName: string;
  handle: string;
  revoked: boolean;
  /** Hops the two agents sent each other; null when they only shared intents. */
  direct: { sent: number; received: number } | null;
  intentsCount: number;
}

export interface ObsAgentFlowApp extends ObsHopRollup {
  appDID: string;
  appName: string;
  /** Which agents called this app in those intents, in hops. May include agents that aren't the picked pair. */
  calledBy: { agentDID: string; count: number; outcome: ObsOutcome }[];
  intentsCount: number;
}

export interface ObsAgentFlow extends ObsByEmail {
  /** With `email`, the person's most recently active DID (see ObsUserFlow). */
  userDID: string;
  agentDID: string;
  peerDID: string | null;
  /** The same list whether or not `peerDID` is set. */
  peers: ObsPeer[];
  /** Apps involved in the agent's intents, or in the intents it shared with `peerDID`. */
  apps: ObsAgentFlowApp[];
}

/** A user who initiated intents in the app-first selection. */
export interface ObsAppFlowUser extends ObsHopRollup {
  userDID: string;
  userName: string;
  email: string;
  subtitle: string;
  kind: "human" | "service";
  signed: boolean;
  intentsCount: number;
}

/** App-first flow: the picked agent's peers in intents that reached the app, and (with a peer) their users. */
export interface ObsAppFlow {
  appDID: string;
  agentDID: string;
  peerDID: string | null;
  /** The same list whether or not `peerDID` is set. */
  peers: ObsPeer[];
  /** Empty unless `peerDID` is set. */
  users: ObsAppFlowUser[];
  usersTotal: number;
}

export interface ObsIntent {
  intentID: string;
  intentTitle: string;
  outcome: ObsOutcome;
  policy: string | null;
  flags: number;
  interactionsCount: number;
  /** Apps reached in this intent through any agent. */
  appDIDs: string[];
  /** Every agent that took part. */
  agents?: { did: string; name: string }[];
  appCalls?: { agentDID: string; appDID: string; count: number }[];
  startedAt: string;
  lastAt: string;
  reviewStatus: string;
}

export interface ObsIntentsPage extends Paged, ObsByEmail {
  intentsList: ObsIntent[];
}

/**
 * A call an app made onward while handling an interaction (/intent-info's
 * `authEvidence.backendCalls`): where it went and how it authenticated.
 */
export interface BackendCall {
  /** e.g. "POST https://learn.microsoft.com/api/mcp", a host, or a participant's DID ("bafy…"). */
  destination: string;
  /** Where the check was observed: "server_out" is the receiver calling onward; "client_out" / "server_in" are the hop itself. */
  source?: string;
  authMethod?: string;
  credentialID?: string;
  /** "accepted", "rejected" or "unknown". */
  authStatus?: string;
}

export interface ObsInteraction {
  interactionID: string;
  from: string;
  fromName: string;
  to: string;
  toName: string;
  /** "trigger" | "delegate" | "response" | … */
  type: string;
  direction: string;
  message: string;
  signature: string;
  threat: boolean;
  threatID: string;
  time: string;
  /** The sender's original envelope (from /intent-info's `rawData`), when the source has it. */
  raw?: unknown;
  /** Onward calls the sending app made (/intent-info's `authEvidence.backendCalls`). */
  backendCalls?: BackendCall[];
}

/** The intent on a path row. The detail fields come back when the paths call is filtered by `intentID`. */
export interface ObsPathIntent {
  id: string;
  /** First few words; `titleFull` is the whole first message. */
  title: string;
  titleFull?: string;
  initiatorDID?: string;
  initiatorName?: string;
  executor?: string;
  flowType?: string;
  chainDepth?: number;
  agentsCount?: number;
  toolsCount?: number;
  interactionsCount?: number;
  startedAt?: string;
  firstInteractionAt?: string;
  lastInteractionAt?: string;
  runtimeSeconds?: number;
  status?: string;
  reviewStatus?: string;
  threatDetected?: boolean;
  interactions?: ObsInteraction[];
}

export interface ObsPath {
  /** `did` is the DID that started the path, even when the call was filtered by `email`. */
  user: { did: string; name: string; email?: string };
  agent: { did: string; name: string };
  peer?: { did: string; name: string } | null;
  app: { did: string; name: string } | null;
  intent: ObsPathIntent | null;
  gate1: { result: "pass" | "fail"; count: number };
  gate2: {
    coca: { result: ObsWallResult; count: number };
    cbac: { result: ObsWallResult; count: number };
    whitelist: { result: ObsWallResult; count: number };
  } | null;
  interactionsCount: number;
  outcome: ObsOutcome;
  policy: string | null;
}

export interface ObsPathsPage extends Paged {
  pathsList: ObsPath[];
}

export interface ObsScope {
  range: ObsRange;
  status: ObsStatus;
}

export interface ObsPathFilter {
  userDID?: string;
  /** Every DID under this email (§4.7). Nothing sends it yet. */
  email?: string;
  agentDID?: string;
  peerDID?: string;
  appDID?: string;
  intentID?: string;
}

export const fetchObsSummary = (s: ObsScope) =>
  apiRequest<ObsSummary>("/observability-summary", { query: { ...s } });

export const fetchObsGraph = (s: ObsScope) =>
  apiRequest<ObsGraph>("/observability-graph", { query: { ...s } });

export const fetchObsUsers = (s: ObsScope, page: number, pageSize = 50, search?: string) =>
  apiRequest<ObsUsersPage>("/observability-users", { query: { ...s, page, pageSize, search } });

export const fetchObsUserFlow = (s: ObsScope, who: ObsUserRef) =>
  apiRequest<ObsUserFlow>("/observability-user-flow", { query: { ...s, userDID: who.userDID, email: who.email } });

export const fetchObsAgentFlow = (s: ObsScope, who: ObsUserRef, agentDID: string, peerDID?: string) =>
  apiRequest<ObsAgentFlow>("/observability-agent-flow", {
    query: { ...s, userDID: who.userDID, email: who.email, agentDID, peerDID },
  });

export const fetchObsAppFlow = (s: ObsScope, appDID: string, agentDID: string, peerDID?: string) =>
  apiRequest<ObsAppFlow>("/observability-app-flow", { query: { ...s, appDID, agentDID, peerDID } });

export const fetchObsIntents = (
  s: ObsScope,
  who: ObsUserRef,
  agentDID: string,
  f: { peerDID?: string; appDID?: string } = {},
  pageSize = 30,
) =>
  apiRequest<ObsIntentsPage>("/observability-intents", {
    query: { ...s, userDID: who.userDID, email: who.email, agentDID, ...f, page: 1, pageSize },
  });

export const fetchObsPaths = (s: ObsScope, f: ObsPathFilter, pageSize = 50) =>
  apiRequest<ObsPathsPage>("/observability-paths", { query: { ...s, ...f, page: 1, pageSize } });

/** One auth check recorded for an interaction: who presented which credential, where, and the result. */
export interface AuthEvidence {
  requestID: string;
  /** Where the check was observed, e.g. "server_in". */
  source: string;
  runID: string;
  /** e.g. "bearer". */
  authMethod: string;
  credentialID: string;
  identityID: string | null;
  /** Who the identity is, e.g. "Shreya Patil (shreya.p@rubix.net)" or "app: <client id>"; null when unnamed. */
  identityName?: string | null;
  /** "accepted", "rejected" or "unknown" (the check wasn't seen). Only "accepted" passes. */
  authStatus: string;
  keyVersion: string;
  /** Empty when the check had no onward destination. */
  destination: string;
  observedAt: string;
}

/**
 * One interaction's evidence. The array keeps the run's order (trunk first, then each branch
 * from start to end); the frontend matches entries to interactions by `interactionID`.
 */
export interface AuthEvidenceInteraction {
  /** Step number in the run; can repeat across branches and skip hops with no evidence. */
  position?: number;
  /** "" on the trunk, else "a", "b", … */
  branch?: string;
  interactionID: string;
  signature: string;
  from: string;
  fromName: string;
  to: string;
  toName: string;
  type: string;
  time: string;
  evidence: AuthEvidence[];
}

export interface IntentAuthEvidence {
  intentID: string;
  /** Every interaction in the intent, with or without evidence. */
  totalInteractions: number;
  /** Interactions that have evidence (the ones listed). */
  count: number;
  interactions: AuthEvidenceInteraction[];
}

/** An auth check passed: "accepted" (or the older "ok"). "rejected" and "unknown" don't (see authTone for colour). */
export const authAccepted = (status?: string) => {
  const s = (status || "").toLowerCase();
  return s === "accepted" || s === "ok";
};

/** How an auth status is coloured: accepted normal, unknown (not seen) yellow, rejected or anything else red. */
export type AuthTone = "ok" | "warn" | "bad";
export function authTone(status?: string): AuthTone {
  const s = (status || "").toLowerCase();
  if (s === "accepted" || s === "ok") return "ok";
  if (s === "unknown" || !s) return "warn";
  return "bad";
}
/** The worse of several checks' tones (red over yellow over normal). */
export const worstAuthTone = (statuses: (string | undefined)[]): AuthTone =>
  statuses.reduce<AuthTone>((w, st) => {
    const t = authTone(st);
    return w === "bad" || t === "bad" ? "bad" : w === "warn" || t === "warn" ? "warn" : "ok";
  }, "ok");

/** How an auth status reads in the UI. */
export function authStatusLabel(status?: string): string {
  const s = (status || "").toLowerCase();
  if (s === "accepted" || s === "ok") return "Accepted";
  if (s === "rejected") return "Rejected";
  if (s === "unknown" || !s) return "Not seen";
  const t = s.replace(/_/g, " ");
  return t[0].toUpperCase() + t.slice(1);
}

/** GET /intent-auth-evidence: the auth evidence recorded for each of an intent's interactions. */
export const fetchIntentAuthEvidence = (intentID: string) =>
  apiRequest<IntentAuthEvidence>("/intent-auth-evidence", { query: { intentID } });
