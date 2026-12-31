import type { Evidence, IntentInfo, Interaction } from "@/lib/api/intent-info";
import { shortenId } from "@/lib/format";

import { findGateway, gatewayName, readGateway } from "./gateway";
import { edgeKey, type GraphItem, layOut, type NodeKind, pillGeometry } from "./graph";
import { incidentTitle } from "./incident-titles";
import { readMessage, shorten } from "./message";

/**
 * Everything the prototype's intent page draws, worked out from `intent-info`. Times are left as
 * ISO text: the browser shows them in the viewer's time zone.
 *
 * It only says what the API says. Where the prototype has sample text the API has no data for,
 * the field is left out and `public/live-intent.js` says so on the page.
 */
export type IntentPage = ReturnType<typeof toIntentPage>;

type HopStatus = "ok" | "warning" | "rejected" | "incident";

const authLabels: Record<string, string> = {
  none: "No auth",
  basic: "Basic",
  bearer_jwt: "Bearer (jwt)",
  bearer_opaque: "Bearer (opaque)",
  api_key: "API key",
};
const authLabel = (method: string) => authLabels[method] ?? (method || "Unknown");

const sourceOrder = ["client_out", "server_in", "server_out"];

/** The host of a URL, port included, which is how the API names resources. */
function hostOf(destination: string) {
  return URL.canParse(destination) ? new URL(destination).host || destination : destination;
}

/** IDs end in their place in the run: "…-12", or "…-2.3" for step 3 of branch 2. */
export function placeInRun(id: string) {
  const [, first = "0", second] = /-(\d+)(?:\.(\d+))?$/.exec(id) ?? [];
  return second === undefined
    ? { branch: 0, step: Number(first) }
    : { branch: Number(first), step: Number(second) };
}

/** Times only have whole seconds, so steps within the same second are ordered by their ID. */
function inOrder(interactions: readonly Interaction[]) {
  return interactions
    .map((interaction) => ({
      interaction,
      time: Date.parse(interaction.time),
      ...placeInRun(interaction.interactionID),
    }))
    .sort((a, b) => a.time - b.time || a.step - b.step || a.branch - b.branch);
}

function toEvidence(evidence: Evidence, from: string, to: string, caller: string, host: string) {
  const title =
    evidence.source === "client_out"
      ? `${from}, as sent`
      : evidence.source === "server_in"
        ? `${to}, as received`
        : evidence.source === "server_out"
          ? `${caller} → ${host}, onward`
          : evidence.source;
  return {
    title,
    short:
      evidence.source === "client_out"
        ? "As sent"
        : evidence.source === "server_in"
          ? "As received"
          : "Onward",
    method: authLabel(evidence.authMethod),
    credential: evidence.credentialID,
    identity: evidence.identityName || evidence.identityID || "",
    destination: evidence.source === "server_out" ? evidence.destination : "",
    keyVersion: evidence.keyVersion,
    observedAt: evidence.observedAt,
    status: evidence.authStatus,
  };
}

export function toIntentPage(info: IntentInfo, geometry = pillGeometry) {
  const steps = inOrder(info.interactions);
  const gatewayDID = findGateway(steps.map(({ interaction }) => interaction));
  const gateway = readGateway(steps, gatewayDID);
  const appNames = new Map(info.apps.map((app) => [app.did, app.name]));
  const names = new Map<string, string>([[info.initiatorDID, info.initiatorName]]);
  for (const { interaction } of steps) {
    if (!names.get(interaction.from)) names.set(interaction.from, interaction.fromName);
    if (!names.get(interaction.to)) names.set(interaction.to, interaction.toName);
  }
  const nameOf = (did: string) =>
    did && did === gatewayDID
      ? gatewayName
      : appNames.get(did) || names.get(did) || shortenId(did) || "Unknown";
  const kindOf = (did: string): NodeKind =>
    did && did === gatewayDID
      ? "gateway"
      : did === info.initiatorDID
        ? "user"
        : appNames.has(did)
          ? "app"
          : "agent";

  const startTime = steps[0]?.time ?? 0;
  const prompt = steps.find(({ interaction }) => interaction.type === "trigger")?.interaction;

  // ---- Who talks to whom
  const items = new Map<string, GraphItem>();
  const addItem = (key: string, kind: NodeKind, name: string) => {
    if (!items.has(key)) items.set(key, { key, kind, name, isIncident: false });
  };
  /** A resource is keyed by its host, which can't be mistaken for a DID because of the prefix. */
  const resourceKey = (evidence: Evidence) => `host:${hostOf(evidence.destination)}`;
  const onwardCalls = (interaction: Interaction) =>
    interaction.authEvidence.filter(
      (evidence) =>
        evidence.source === "server_out" &&
        evidence.destination &&
        !gateway.isDestination(interaction, evidence.destination),
    );
  /** The app in front of the ADNA Gateway for this call or check. */
  const toolOf = (interaction: Interaction) => {
    const tool = gateway.toolOf(interaction);
    return tool && { key: tool.key, name: tool.name || appNames.get(tool.keyHash) || "MCP" };
  };
  /** It has no envelope of its own, so it is shown inside the call to the gateway. */
  const viaOf = (interaction: Interaction) =>
    interaction.from === interaction.to ? undefined : toolOf(interaction);
  /** Who makes the onward calls. */
  const callerOf = (interaction: Interaction) => toolOf(interaction)?.key ?? interaction.to;

  const links: [string, string][] = [];
  for (const { interaction } of steps) {
    addItem(interaction.from, kindOf(interaction.from), nameOf(interaction.from));
    addItem(interaction.to, kindOf(interaction.to), nameOf(interaction.to));
    const tool = toolOf(interaction);
    if (tool) addItem(tool.key, "app", tool.name);
    const via = viaOf(interaction);
    if (via) links.push([interaction.from, via.key], [via.key, interaction.to]);
    else links.push([interaction.from, interaction.to]);
    if (interaction.threat) items.get(interaction.to)!.isIncident = true;
    for (const call of onwardCalls(interaction)) {
      addItem(resourceKey(call), "resource", hostOf(call.destination));
      links.push([callerOf(interaction), resourceKey(call)]);
    }
  }
  const { nodes, edges, positionOf, hub } = layOut([...items.values()], links, geometry);
  const at = (key: string) => positionOf.get(key) ?? key;

  // ---- Hops
  const hops = steps.map(({ interaction, time, branch }, index) => {
    const n = index + 1;
    const from = nameOf(interaction.from);
    const to = nameOf(interaction.to);
    const isSelf = interaction.from === interaction.to;
    const isPrompt = interaction.type === "trigger";
    const message = readMessage(interaction.message);
    const evidence = interaction.authEvidence.toSorted(
      (a, b) => sourceOrder.indexOf(a.source) - sourceOrder.indexOf(b.source),
    );
    const rejected = evidence.find((entry) => entry.authStatus === "rejected");
    const warningTitle = [...new Set(interaction.warnings.map((warning) => warning.title))].join(
      ", ",
    );

    const status: HopStatus = interaction.threat
      ? "incident"
      : rejected
        ? "rejected"
        : interaction.warnings.length > 0
          ? "warning"
          : "ok";
    const issue =
      status === "incident"
        ? incidentTitle(interaction.rawData.status_code)
        : status === "rejected"
          ? authLabel(rejected?.authMethod ?? "")
          : warningTitle;
    const labels: Record<HopStatus, string> = {
      ok: "",
      incident: `Incident · ${issue}`,
      rejected: `Rejected · ${issue}`,
      warning: `Warning · ${issue}`,
    };

    // `parent_envelope` repeats every earlier hop inside each hop: 25 hops are 300 KB with it.
    const raw = Object.fromEntries(
      Object.entries(interaction.rawData).filter(([key]) => key !== "parent_envelope"),
    );
    const asText = (value: unknown) => (typeof value === "string" ? value : "");
    const isAllowed = isSelf && message.allowed !== undefined && status === "ok";
    const checks = gateway.checksOf(interaction);
    const isGatewayCheck = isSelf && checks.length > 0 && status !== "incident";
    const isCheck = isAllowed || isGatewayCheck;
    const via = viaOf(interaction);
    const caller = toolOf(interaction)?.name ?? to;

    return {
      n,
      id: interaction.interactionID,
      branch,
      t: Math.max(0, (time - startTime) / 1000),
      status,
      issue,
      /** The incident's error code. */
      code:
        status === "incident" && typeof interaction.rawData.status_code === "number"
          ? interaction.rawData.status_code
          : undefined,
      warning: warningTitle,
      label: status === "ok" ? null : [String(n), labels[status]],
      kind: isCheck ? "check" : "full",
      text: isAllowed
        ? `${from} allowed ${message.allowed}`
        : isGatewayCheck
          ? `${from} checks`
          : "",
      from,
      to,
      title: isSelf && !isCheck ? (status === "incident" ? `${from} check · ${issue}` : from) : "",
      desc: isPrompt ? shorten(`“${interaction.message}”`, 240) : message.description,
      method: isPrompt ? "TRIGGER" : status === "incident" ? "CHECK" : message.method,
      call: isPrompt ? `Prompt from ${from}` : status === "incident" ? issue : message.call,
      body: message.body,
      json: message.json,
      cred: evidence.length > 0,
      evidence: evidence.map((entry) =>
        toEvidence(
          entry,
          from,
          to,
          caller,
          gateway.isDestination(interaction, entry.destination)
            ? gatewayName
            : hostOf(entry.destination),
        ),
      ),
      checks,
      via: via && {
        node: at(via.key),
        legs: [
          { from, to: via.name },
          { from: via.name, to },
        ],
      },
      /** The onward calls that carried a credential. */
      keysTo: onwardCalls(interaction)
        .filter((call) => call.authMethod !== "none")
        .map((call) => at(resourceKey(call))),
      on: [...new Set([at(interaction.from), at(interaction.to)])],
      /** Every node the hop reaches, onward calls included. */
      reaches: [
        ...new Set([
          at(interaction.from),
          ...(via ? [at(via.key)] : []),
          at(interaction.to),
          ...onwardCalls(interaction).map((call) => at(resourceKey(call))),
        ]),
      ],
      edges: [
        ...(via
          ? [edgeKey(at(interaction.from), at(via.key)), edgeKey(at(via.key), at(interaction.to))]
          : [edgeKey(at(interaction.from), at(interaction.to))]),
        ...onwardCalls(interaction).map((call) =>
          edgeKey(at(callerOf(interaction)), at(resourceKey(call))),
        ),
      ].filter((key) => key in edges),
      run: asText(interaction.rawData.run_id),
      hash: asText(interaction.rawData.hash) || interaction.signature,
      raw: Object.keys(raw).length > 0 ? JSON.stringify(raw, null, 2) : "",
    };
  });

  // ---- Summary
  const incidents = hops.filter((hop) => hop.status === "incident");
  const warned = hops.filter((hop) => hop.warning);
  const rejectedHops = hops.filter((hop) => hop.status === "rejected");
  const firstIncident = incidents[0];
  const firstWarning = warned[0];
  const lastSecond = hops.at(-1)?.t ?? 0;

  const callout = firstIncident
    ? {
        kind: "inc",
        title: `Incident · ${firstIncident.issue} at hop ${firstIncident.n}`,
        text: firstIncident.desc,
        hop: firstIncident.n,
      }
    : firstWarning
      ? {
          kind: "warn",
          title: `Warning · ${firstWarning.warning} at hop ${firstWarning.n}`,
          text: `Seen on ${warned.length} ${warned.length === 1 ? "hop" : "hops"}.`,
          hop: firstWarning.n,
        }
      : null;

  const ofKind = (kind: NodeKind) => [...items.values()].filter((item) => item.kind === kind);
  const firstHopOf = (key: string | undefined) =>
    Math.max(
      0,
      steps.findIndex(
        ({ interaction }) =>
          interaction.from === key || interaction.to === key || toolOf(interaction)?.key === key,
      ),
    ) + 1;
  const summarize = (values: readonly string[]) => {
    const unique = [...new Set(values)];
    return unique.length > 2
      ? `${unique.slice(0, 2).join(", ")} +${unique.length - 2}`
      : unique.join(", ") || "None";
  };
  const agents = ofKind("agent");
  const apps = ofKind("app");
  const trusted = info.resources.filter((resource) => resource.trustStatus === "Trusted").length;

  /** Label, count, icon, text, what a click does, and the hop it opens. */
  type Row = [string, number, string, string, string, number?];
  const rows: Row[] = [
    [
      "Agents",
      agents.length,
      "bot",
      summarize(agents.map(({ name }) => name)),
      "go-hop",
      firstHopOf(agents[0]?.key),
    ],
    [
      "Apps",
      apps.length,
      "globe",
      summarize(apps.map(({ name }) => name)),
      "go-hop",
      firstHopOf(apps[0]?.key),
    ],
    [
      "Resources",
      info.resources.length,
      "server",
      summarize(info.resources.map(({ name }) => name)),
      "go-res",
    ],
    firstIncident
      ? [
          "Incidents",
          incidents.length,
          "shieldx-red13",
          `${firstIncident.issue} · hop ${firstIncident.n}`,
          "go-hop",
          firstIncident.n,
        ]
      : ["Incidents", 0, "check13", "None", ""],
    firstWarning
      ? [
          "Warnings",
          warned.length,
          "alert",
          summarize(warned.map(({ warning }) => warning)),
          "go-hop",
          firstWarning.n,
        ]
      : ["Warnings", 0, "check13", "None", ""],
  ];

  /** Where a key icon goes: under each resource that was called with a credential. */
  const keys = [
    ...new Set(
      steps.flatMap(({ interaction }) =>
        onwardCalls(interaction)
          .filter((call) => call.authMethod !== "none")
          .map((call) => at(resourceKey(call))),
      ),
    ),
  ].flatMap((key) => {
    const node = nodes[key];
    return node ? [[Math.round(node.x + node.w / 2) - 3.5, node.y + 60.5]] : [];
  });

  return {
    id: info.intentID,
    /** The app in the middle of the flow, usually the gateway. */
    hub,
    agentNames: agents.map(({ name }) => name),
    appNames: apps.map(({ name }) => name),
    warnings: firstWarning ? { count: warned.length, hop: firstWarning.n } : null,
    startedAt: steps[0]?.interaction.time ?? "",
    /** Length of the time axis: at least a second, so it can be drawn. */
    T: Math.max(1, Math.ceil(lastSecond)),
    ran: Math.round(info.runtimeSeconds),
    result: firstIncident ? "blocked" : firstWarning ? "warning" : "successful",
    status: info.status,
    reviewStatus: info.reviewStatus,
    owner: nameOf(info.initiatorDID),
    prompt: prompt?.message ?? "",
    trust:
      info.resources.length === 0
        ? "None"
        : trusted === info.resources.length
          ? "Trusted"
          : `${trusted} of ${info.resources.length} trusted`,
    callout,
    rows,
    resources: info.resources.map((resource) => ({
      icon: nodes[`host:${resource.resourceID}`]?.icon ?? "globe14",
      name: resource.name || resource.resourceID,
      host: resource.resourceID,
      detail: `${resource.urls.length} ${resource.urls.length === 1 ? "URL" : "URLs"} called`,
      trust: resource.trustStatus,
    })),
    nodes,
    edges,
    keys,
    redEdges: [...new Set([...incidents, ...rejectedHops].flatMap((hop) => hop.edges.slice(0, 1)))],
    hops,
    defHop: firstIncident?.n ?? firstWarning?.n ?? Math.max(1, hops.length),
  };
}
