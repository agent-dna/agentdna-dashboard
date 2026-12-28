import type { IntentInfo } from "@/lib/api/intent-info";
import { shortenId } from "@/lib/format";

import type { FlowHop, FlowNode, IntentFlow, Notice, Outcome } from "./flow";
import { cardGeometry, type NodeKind } from "./graph";
import { hopChecks } from "./hop-checks";
import { shorten } from "./message";
import { toIntentPage } from "./model";

type Page = ReturnType<typeof toIntentPage>;
type Hop = Page["hops"][number];

const kinds: Record<NodeKind, { kind: FlowNode["kind"]; subtitle: string }> = {
  user: { kind: "person", subtitle: "Person" },
  agent: { kind: "agent", subtitle: "Agent" },
  app: { kind: "app", subtitle: "App" },
  resource: { kind: "app", subtitle: "Resource" },
  gateway: { kind: "gateway", subtitle: "Gateway" },
};

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * The intent page from the API's `intent-info`. The API doesn't send LHI scores, the person's
 * sign-in or the provenance record, so those are left out.
 */
export function toIntentFlow(info: IntentInfo, gatewayDID?: string): IntentFlow {
  const page = toIntentPage(info, cardGeometry, gatewayDID);
  const withKey = new Set(page.hops.flatMap((hop) => hop.keysTo));
  const statusLabels = { blocked: "Blocked", warning: "Warning" };

  return {
    id: page.id,
    result: page.result === "blocked" || page.result === "warning" ? page.result : "successful",
    statusLabel:
      page.result === "blocked" || page.result === "warning"
        ? statusLabels[page.result]
        : capitalize(page.status || "unknown"),
    startedAt: page.startedAt,
    duration: page.T,
    prompt: page.prompt ? `“${page.prompt}”` : "No prompt recorded",
    owner: { name: page.owner },
    isReviewed: page.reviewStatus === "Acknowledged",
    notice: page.callout && {
      tone: page.callout.kind === "inc" ? "incident" : "warning",
      title: page.callout.title,
      text: page.callout.text,
      hop: page.callout.hop,
    },
    warnings: page.warnings,
    agents: page.agentNames,
    apps: page.appNames,
    resources: page.resources,
    nodes: Object.fromEntries(
      Object.entries(page.nodes).map(([key, node]): [string, FlowNode] => [
        key,
        {
          ...(key === page.hub && node.kind !== "gateway"
            ? { kind: "gateway", subtitle: "App" }
            : kinds[node.kind]),
          x: node.x,
          y: node.y,
          icon: node.icon,
          name: node.name,
          hasKey: withKey.has(key),
        },
      ]),
    ),
    edges: Object.fromEntries(
      Object.entries(page.edges).map(([key, [line, arrow, labelX, labelY]]) => [
        key,
        {
          line,
          arrow,
          labelX,
          labelY,
          tone: page.redEdges.includes(key) ? ("red" as const) : undefined,
        },
      ]),
    ),
    hops: page.hops.map((hop) => toFlowHop(hop, page.hops)),
    mainHop: page.defHop,
  };
}

function toFlowHop(hop: Hop, hops: readonly Hop[]): FlowHop {
  const { evidence } = hop;
  const sent = evidence.find((entry) => entry.credential) ?? evidence[0];
  const isRejected = evidence.some((entry) => entry.status === "rejected");
  const [from, to] = hop.on;

  return {
    n: hop.n,
    id: hop.id,
    seconds: hop.t,
    kind: hop.kind === "check" ? "check" : hop.method === "TRIGGER" ? "prompt" : "call",
    status: hop.status,
    title: hop.title || hop.text || `${hop.from} → ${hop.to}`,
    description: hop.desc,
    issue: hop.issue,
    from,
    // A step a node takes on its own has one node.
    to: to ?? from,
    nodes: hop.reaches,
    via: hop.via?.node,
    legs: hop.via?.legs,
    host: to ?? from ?? "",
    edges: hop.edges,
    label: {
      n: String(hop.n),
      text: hop.label?.[1] ?? shorten(hop.text || hop.desc, 34),
    },
    method: hop.method,
    call: hop.call,
    body: hop.body,
    json: hop.json,
    credential: isRejected ? "bad" : evidence.some((entry) => entry.credential) ? "ok" : undefined,
    credentialChip: sent && (isRejected || sent.credential) ? { text: sent.method } : undefined,
    isForwarded: hop.keysTo.length > 0,
    credentialLines: evidence.map((entry) => ({
      label: entry.short,
      value: [entry.method, entry.credential && shortenId(entry.credential)]
        .filter(Boolean)
        .join(" · "),
      outcome: outcomeOf(entry.status),
    })),
    credentialParts: evidence.map((entry) => ({
      title: entry.title,
      outcome: outcomeOf(entry.status),
      facts: [
        { label: "Auth method", value: entry.method },
        { label: "Credential", value: entry.credential ? shortenId(entry.credential) : "—" },
        { label: "Identity", value: entry.identity || "Not identified" },
        { label: "Destination", value: entry.destination },
        { label: "Key version", value: entry.keyVersion },
        {
          label: "Observed",
          value: Number.isNaN(Date.parse(entry.observedAt)) ? "" : entry.observedAt,
          isTime: true,
        },
      ].filter((fact) => fact.value),
    })),
    tags: tagsOf(hop),
    checks: hopChecks(hop, hops),
    notice: noticeOf(hop, hops),
    run: hop.run,
    hash: hop.hash,
    raw: hop.raw,
  };
}

const outcomeOf = (status: string): Outcome =>
  status === "accepted"
    ? { text: "Accepted" }
    : status === "rejected"
      ? { text: "Rejected", tone: "red" }
      : { text: capitalize(status || "unknown"), tone: "mute" };

function tagsOf(hop: Hop): FlowHop["tags"] {
  const tags: FlowHop["tags"][number][] = [];
  if (hop.status === "incident")
    tags.push({ icon: "shieldx-red", text: `Incident · ${hop.issue}` });
  else if (hop.status === "rejected") tags.push({ icon: "ban", text: "Rejected" });
  else if (hop.checks.some((check) => check.status === "failed"))
    tags.push({ icon: "ban", text: "Check failed" });
  else if (hop.kind === "check") tags.push({ icon: "check-green", text: "Allowed" });
  if (hop.warning) tags.push({ icon: "alert12-amber", text: `Warning · ${hop.warning}` });
  if (tags.length === 0) tags.push({ icon: "check-green", text: "No issues" });

  const credential = hop.evidence.find((entry) => entry.credential);
  if (credential) tags.push({ icon: "key-grey", text: credential.method });
  return tags;
}

/** What went wrong on this hop. The first incident is already in the list right above it. */
function noticeOf(hop: Hop, hops: readonly Hop[]): Notice | undefined {
  if (hop.status !== "rejected") return undefined;
  const incident = hops.find((other) => other.n > hop.n && other.status === "incident");
  return {
    tone: "incident",
    title: "Call rejected",
    text: incident
      ? `An incident followed at hop ${incident.n}.`
      : "The receiver didn’t accept this call.",
    hop: incident?.n,
  };
}
