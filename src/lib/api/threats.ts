import "server-only";

import { cache } from "react";
import { z } from "zod";

import type { CheckKey, RiskKey } from "@/config/checks";
import { checkOfCode, riskOfSeverity } from "@/config/error-codes";
import { apiGet } from "@/lib/api/client";
import { getIntentsSince, type Intent } from "@/lib/api/intents";
import { getAllPages, listOf } from "@/lib/api/pages";
import type { ApiResult } from "@/lib/api/types";

const threatSchema = z.object({
  interactionID: z.string(),
  intentID: z.string(),
  threatID: z.string(),
  from: z.string(),
  fromName: z.string(),
  to: z.string(),
  toName: z.string(),
  time: z.iso.datetime({ offset: true }),
  message: z.string(),
  threatCode: z.number(),
  threatTitle: z.string(),
});

const codeSchema = z.object({ threat_code: z.string(), severity: z.string() });

/** One stopped or flagged call. An intent can have several. */
export type Threat = {
  id: string;
  intentId: string;
  /** The intent it is part of. `undefined` when it started before the time asked for. */
  intent: Intent | undefined;
  /** 0 when the API doesn't know the code. */
  code: number;
  title: string;
  severity: RiskKey;
  /** `null` for an error that isn't from one of the checks. */
  check: CheckKey | null;
  from: { did: string; name: string };
  to: { did: string; name: string };
  time: number;
  message: string;
};

export type Threats = { items: Threat[]; isComplete: boolean };

/**
 * The intents with an incident since `since`. When the page loads every intent anyway, from `allSince` on, and
 * that goes back far enough, they come from that list instead of from requests of their own.
 */
async function getThreatIntents(since: number, allSince: number | undefined) {
  if (allSince === undefined || allSince > since) return getIntentsSince("threats", since);
  const all = await getIntentsSince("all", allSince);
  // A list that is too long to load entirely can miss some that the shorter one has.
  return all.ok && !all.data.isComplete ? getIntentsSince("threats", since) : all;
}

/**
 * Every incident since `since` (epoch ms), newest first, with its intent. Pages count these themselves,
 * because the API has no counts per date range.
 *
 * `allIntentsSince`: what the page itself passes to `getIntentsSince("all", …)`, if it does.
 */
export const getThreatsSince = cache(
  async (since: number, allIntentsSince?: number): Promise<ApiResult<Threats>> => {
    const [threats, codes, intents] = await Promise.all([
      getAllPages("/threats-list", "threatsList", threatSchema, {
        idOf: ({ interactionID }) => interactionID,
        isOld: ({ time }) => Date.parse(time) < since,
      }),
      apiGet("/top-threats", {}, listOf(codeSchema)),
      getThreatIntents(since, allIntentsSince),
    ]);
    if (!threats.ok) return threats;
    if (!codes.ok) return codes;
    if (!intents.ok) return intents;

    const severities = new Map(codes.data.map((code) => [Number(code.threat_code), code.severity]));
    const intentById = new Map(intents.data.items.map((intent) => [intent.intentID, intent]));
    return {
      ...threats,
      data: {
        isComplete: threats.data.isComplete,
        items: threats.data.items.map((threat) => ({
          id: threat.interactionID,
          intentId: threat.intentID,
          intent: intentById.get(threat.intentID),
          code: threat.threatCode,
          title: threat.threatTitle,
          severity: riskOfSeverity(severities.get(threat.threatCode) ?? ""),
          check: checkOfCode(threat.threatCode),
          from: { did: threat.from, name: threat.fromName || threat.from },
          to: { did: threat.to, name: threat.toName || threat.to },
          time: Date.parse(threat.time),
          message: threat.message,
        })),
      },
    };
  },
);

export function severityCounts(threats: readonly Threat[]) {
  const counts = { C: 0, H: 0, M: 0, L: 0 };
  for (const { severity } of threats) counts[severity] += 1;
  return counts;
}

export function checkCounts(threats: readonly Threat[]) {
  const counts = { grade: 0, cbac: 0, safe: 0 };
  for (const { check } of threats) if (check) counts[check] += 1;
  return counts;
}

/** The threats of each group, largest group first. */
export function groupThreats<K>(threats: readonly Threat[], keyOf: (threat: Threat) => K) {
  const groups = new Map<K, Threat[]>();
  for (const threat of threats) {
    const key = keyOf(threat);
    const group = groups.get(key);
    if (group) group.push(threat);
    else groups.set(key, [threat]);
  }
  return [...groups].sort(([, a], [, b]) => b.length - a.length);
}
