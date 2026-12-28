import "server-only";

import { z } from "zod";

import type { CheckKey, RiskKey } from "@/config/checks";
import { getActivityGraph } from "@/lib/api/activity";
import { getApps } from "@/lib/api/apps";
import { apiGet } from "@/lib/api/client";
import { type ErrorCode, toErrorCodes, toIncident } from "@/lib/api/incidents";
import { getIntentList, getIntentsSince } from "@/lib/api/intents";
import { getNow } from "@/lib/api/now";
import { getAgentRecords } from "@/lib/api/registry";
import { getThreatsSince, type Threat } from "@/lib/api/threats";
import type { ApiResult } from "@/lib/api/types";
import { formatCount } from "@/lib/format";
import {
  allTimeOf,
  countPerSlot,
  isAllTime,
  type Period,
  type PeriodTimes,
  slotLabels,
  timesOf,
} from "@/lib/ranges";

export type HomeIncident = {
  id: string;
  intentId: string;
  error: string;
  /** Its error code, as text: the `key` of one of the `incidentCategories`, or of none. */
  category: string;
  severity: RiskKey;
  prompt: string;
  minutesAgo: number;
  agents: string[];
  apps: string[];
};

/** `active` ran an intent (or were called) in the period; `null` when the API can't tell. */
export type EntityCounts = {
  active: number | null;
  total: number;
  /** `null` when the API can't tell. */
  withIncident: number | null;
};

export type HomeSignal = {
  check: CheckKey | null;
  value: number;
  /** `value` one period earlier. `null` for all time. */
  previous: number | null;
  /** One per entry in `axis`. */
  points: number[];
};

export type HomeReport = {
  intents: { successful: number; withIncident: number };
  incidents: number;
  /** The most frequent errors. Their counts don't have to cover every incident. */
  incidentCategories: { key: string; label: string; count: number }[];
  /** Newest first, with some of each category: the table shows four. */
  latestIncidents: HomeIncident[];
  /** The latest critical incident, or `null`. */
  critical: { intentId: string; summary: string; detail: string } | null;
  agents: EntityCounts;
  /** Destinations that agents' tools called, as on the Apps page. Not the tools themselves. */
  apps: EntityCounts;
  /** Incidents by the check that raised them. */
  signals: HomeSignal[];
  /** Labels under the chart, oldest first, and the longer ones shown while pointing at it. */
  axis: string[];
  pointLabels: string[];
};

const CATEGORIES = 4;
const ROWS_PER_CATEGORY = 12;

/** Everything Home shows for a period. */
export async function getHomeReport(period: Period): Promise<ApiResult<HomeReport>> {
  const now = await getNow();
  // `null` for all time: when it starts depends on the incidents.
  const days = isAllTime(period) ? null : timesOf(period, now);
  const [threats, intents, agents, apps, graph] = await Promise.all([
    getThreatsSince(days ? days.previousStart : 0),
    getIntentCounts(days),
    getAgentRecords(),
    getAppCounts(period),
    // The activity endpoints don't take dates.
    "range" in period ? getActivityGraph(period.range) : null,
  ]);
  if (!threats.ok) return threats;
  if (!intents.ok) return intents;
  if (!agents.ok) return agents;
  if (!apps.ok) return apps;

  const times =
    days ??
    allTimeOf(
      threats.data.items.map(({ time }) => time),
      now,
    );
  const current = threats.data.items.filter(({ time }) => time >= times.start && time < times.end);
  const before = threats.data.items.filter(({ time }) => time < times.start);
  const codes = toErrorCodes(current);
  const labels = slotLabels(times);
  const touched = new Set(current.flatMap(({ from, to }) => [from.did, to.did]));

  return {
    ok: true,
    receivedAt: now,
    data: {
      intents: intents.data,
      incidents: current.length,
      incidentCategories: codes
        .slice(0, CATEGORIES)
        .map(({ code, name, count }) => ({ key: String(code), label: name, count })),
      latestIncidents: latestOfEach(current, codes).map((threat) => {
        const { code, ...incident } = toIncident(threat, now);
        return { ...incident, category: String(code), error: threat.title };
      }),
      critical: toCritical(current),
      agents: {
        active: graph?.ok ? graph.data.agents.length : null,
        total: agents.data.total,
        withIncident: agents.data.items.filter(({ agentID }) => touched.has(agentID)).length,
      },
      apps: apps.data,
      signals: ([null, "grade", "cbac", "safe"] as const).toReversed().map((check) => {
        const own = current.filter((threat) => threat.check === check);
        return {
          check,
          value: own.length,
          previous: days && before.filter((threat) => threat.check === check).length,
          points: countPerSlot(
            times,
            own.map(({ time }) => time),
          ),
        };
      }),
      axis: labels.map(({ axis }) => axis),
      pointLabels: labels.map(({ label }) => label),
    },
  };
}

async function getIntentCounts(
  times: PeriodTimes | null,
): Promise<ApiResult<HomeReport["intents"]>> {
  if (!times) {
    // The API counts these itself. The list can be longer than we load.
    const list = await getIntentList({ page: 1, filter: "all" });
    if (!list.ok) return list;
    const { safe, threats } = list.data.counts;
    return { ...list, data: { successful: safe, withIncident: threats } };
  }
  const intents = await getIntentsSince("all", times.start);
  if (!intents.ok) return intents;
  const started = intents.data.items.filter(({ startedAt }) => Date.parse(startedAt) < times.end);
  const withIncident = started.filter(({ threatDetected }) => threatDetected).length;
  return { ...intents, data: { successful: started.length - withIncident, withIncident } };
}

const metricsSchema = z.object({
  report: z.object({
    apps: z.object({ total: z.number(), active: z.number(), withIncident: z.number() }),
  }),
});

/**
 * `/home-metrics` has no all time, and an older API has no `report` in it. The list can still tell how
 * many apps there are: every one that was ever called.
 */
async function getAppCounts(period: Period): Promise<ApiResult<EntityCounts>> {
  if (!isAllTime(period)) {
    const metrics = await apiGet("/home-metrics", period, metricsSchema, { isOptional: true });
    if (metrics.ok) return { ...metrics, data: metrics.data.report.apps };
  }
  const apps = await getApps();
  return apps.ok
    ? { ...apps, data: { active: null, total: apps.data.length, withIncident: null } }
    : apps;
}

/** The newest incidents overall and of each category, so that every filter has rows to show. */
function latestOfEach(threats: readonly Threat[], codes: readonly ErrorCode[]) {
  const wanted = new Set([
    ...threats.slice(0, ROWS_PER_CATEGORY),
    ...codes
      .slice(0, CATEGORIES)
      .flatMap(({ code }) =>
        threats.filter((threat) => threat.code === code).slice(0, ROWS_PER_CATEGORY),
      ),
  ]);
  return threats.filter((threat) => wanted.has(threat));
}

function toCritical(threats: readonly Threat[]): HomeReport["critical"] {
  const critical = threats.filter(({ severity }) => severity === "C");
  const [latest] = critical;
  if (!latest) return null;
  return {
    intentId: latest.intentId,
    summary: `${latest.title} · ${latest.from.name} → ${latest.to.name}`,
    detail: `${latest.message || latest.title} (${formatCount(critical.length, "critical incident")})`,
  };
}
