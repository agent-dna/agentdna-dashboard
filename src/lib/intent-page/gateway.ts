import { checks as knownChecks } from "@/config/checks";
import type { Evidence, Interaction } from "@/lib/api/intent-info";

import type { Check, CheckResult, HopChecks } from "./flow";

/*
 * The ADNA Gateway. Agents reach it through an MCP or another gateway that has no DID and signs no
 * envelope: only the evidence names it. The gateway then signs an envelope to itself for its checks.
 */
export const gatewayName = "ADNA Gateway";

type Step = { interaction: Interaction; branch: number; step: number };
type EvidenceCheck = Evidence["checks"][number];
type Tool = { key: string; keyHash: string; name: string };

const results: Record<string, CheckResult> = {
  passed: "ok",
  failed: "fail",
  warning: "warn",
  skipped: "skip",
};
/** What the gateway calls itself: "adna-gateway", "ADNA Gateway". */
const ownName = /^adna[\s_-]?gateway$/i;

/**
 * The gateway's DID, which changes when it is set up again. Only the gateway reports checks, so it is
 * the one that received a call with checks. Runs without any go by its name.
 */
export function findGateway(interactions: readonly Interaction[]): string | undefined {
  const checked = interactions.find(({ authEvidence }) =>
    authEvidence.some(({ checks }) => checks.length > 0),
  );
  if (checked) return checked.to;
  for (const { from, fromName, to, toName } of interactions) {
    if (ownName.test(toName.trim())) return to;
    if (ownName.test(fromName.trim())) return from;
  }
  return undefined;
}

const resultOf = (status: string) => results[status] ?? "skip";
const worstFirst: readonly CheckResult[] = ["fail", "warn", "ok", "skip"];

/** The app in front of the gateway. Its own onward call names it best. */
function findTool({ authEvidence }: Interaction): Tool | undefined {
  const named = authEvidence.filter(({ resInfo }) => resInfo.keyHash || resInfo.name);
  const best = named.find(({ source }) => source === "server_out") ?? named[0];
  if (!best) return undefined;
  const { keyHash, name } = best.resInfo;
  return { key: `tool:${keyHash || name}`, keyHash, name };
}

/** Each check once, with its worst result when several observers sent it. */
function mergeChecks(interactions: readonly Interaction[]) {
  const merged = new Map<string, EvidenceCheck>();
  for (const check of interactions.flatMap(({ authEvidence }) =>
    authEvidence.flatMap(({ checks }) => checks),
  )) {
    const known = merged.get(check.type);
    const rank = (status: string) => worstFirst.indexOf(resultOf(status));
    if (!known || rank(check.status) < rank(known.status)) merged.set(check.type, check);
  }
  return [...merged.values()];
}

/**
 * Pairs each call to the gateway with the envelope of its checks, which comes right after it in the
 * same branch. The evidence can be on either of the two.
 */
export function readGateway(steps: readonly Step[], gatewayDID: string | undefined) {
  const tools = new Map<Interaction, Tool>();
  const checks = new Map<Interaction, readonly EvidenceCheck[]>();
  const isTo = ({ to }: Interaction) => Boolean(gatewayDID) && to === gatewayDID;
  const isOwn = (interaction: Interaction) =>
    isTo(interaction) && interaction.from === interaction.to;

  const inBranches = steps.toSorted((a, b) => a.branch - b.branch || a.step - b.step);
  inBranches.forEach(({ interaction, branch }, index) => {
    if (!isTo(interaction)) return;
    const previous = inBranches[index - 1];
    if (
      isOwn(interaction) &&
      previous?.branch === branch &&
      isTo(previous.interaction) &&
      !isOwn(previous.interaction)
    )
      return; // Done together with its call.

    const next = inBranches[index + 1];
    const own =
      !isOwn(interaction) && next?.branch === branch && isOwn(next.interaction)
        ? next.interaction
        : undefined;
    const pair = own ? [interaction, own] : [interaction];
    const tool = pair.map(findTool).find((found) => found !== undefined);
    if (tool) for (const item of pair) tools.set(item, tool);
    // Without an envelope for the checks, they stay on the call.
    checks.set(own ?? interaction, mergeChecks(pair));
  });

  return {
    toolOf: (interaction: Interaction) => tools.get(interaction),
    checksOf: (interaction: Interaction) => checks.get(interaction) ?? [],
    /** The observer can name the gateway as the destination, which is not another app. */
    isDestination: (interaction: Interaction, destination: string) =>
      isTo(interaction) && (destination === gatewayDID || destination.startsWith("did:")),
  };
}

const labels: Record<string, string> = {
  grade: knownChecks.grade.label,
  cbac: knownChecks.cbac.label,
  safelist: knownChecks.safe.label,
};
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function toHopChecks(checks: readonly EvidenceCheck[]): HopChecks | undefined {
  if (checks.length === 0) return undefined;
  const items = checks.map(({ type, status, message }): Check => {
    const text = capitalize(status || "unknown");
    return {
      name: labels[type] ?? capitalize(type || "check"),
      detail: message ? `${text} · ${message}` : text,
      short: text,
      result: resultOf(status),
    };
  });
  const failed = items.filter(({ result }) => result === "fail");
  const passed = items.filter(({ result }) => result === "ok");
  return {
    kind: "gateway",
    summary:
      failed.length > 0
        ? `${failed.map(({ name }) => name).join(", ")} failed`
        : `${passed.length} of ${items.length} passed`,
    items,
  };
}
