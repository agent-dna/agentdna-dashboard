import "server-only";

import type { CheckKey, RiskKey } from "@/config/checks";
import { levelOfRisk } from "@/config/error-codes";
import { getActivityGraph } from "@/lib/api/activity";
import { getIntentsSince } from "@/lib/api/intents";
import { getNow } from "@/lib/api/now";
import { getThreatsSince, groupThreats, severityCounts, type Threat } from "@/lib/api/threats";
import type { ApiResult } from "@/lib/api/types";
import { isWithin, loadFrom, type Period, timesOfAny } from "@/lib/ranges";

export type ErrorCode = {
  code: number;
  name: string;
  /** Critical, high or low: the color of the code's badge. */
  level: "c" | "h" | "l";
  /** The check that answers with this code. `null`: an error of a tool, or an unknown one. */
  check: CheckKey | null;
  /** Incidents with this code in the range. */
  count: number;
};

export type Incident = {
  id: string;
  intentId: string;
  prompt: string;
  code: number;
  severity: RiskKey;
  /** The agents of the call that went wrong. */
  agents: string[];
  /** Every app of the intent. */
  apps: string[];
  startedBy: string;
  minutesAgo: number;
};

export type IncidentReport = {
  total: number;
  previousTotal: number;
  intents: number;
  intentsWithIncident: number;
  bySeverity: Record<RiskKey, number>;
  /** Agents that made a call that went wrong. */
  agentsWithIncidents: number;
  /** `null` when it couldn't be loaded. */
  agentsThatRan: number | null;
  /** Incidents of the five agents with the most. */
  topAgentsIncidents: number;
  /** Most frequent first. */
  codes: ErrorCode[];
  /** The latest incidents, newest first. `total` counts all of them. */
  latest: Incident[];
};

const MAX_ROWS = 500;

/** The two ends of a call that are agents: the rest are the person who started it and the apps. */
export function agentsOf({ from, to, intent }: Threat) {
  const others = new Set([intent?.initiatorDID, ...(intent?.apps ?? []).map(({ did }) => did)]);
  return [from, to].filter(({ did }) => !others.has(did));
}

export function toIncident(threat: Threat, now: number): Incident {
  const { intent } = threat;
  return {
    id: threat.id,
    intentId: threat.intentId,
    prompt: intent?.titleFull || threat.message || "No prompt recorded",
    code: threat.code,
    severity: threat.severity,
    agents: [...new Set(agentsOf(threat).map(({ name }) => name))],
    apps: intent?.apps.map(({ name }) => name).filter(Boolean) ?? [],
    startedBy: intent?.initiatorName ?? "",
    minutesAgo: (now - threat.time) / 60_000,
  };
}

/** The errors of these incidents, most frequent first. */
export const toErrorCodes = (threats: readonly Threat[]): ErrorCode[] =>
  groupThreats(threats, ({ code }) => code).flatMap(([code, group]) => {
    const [first] = group;
    return first
      ? [
          {
            code,
            name: first.title,
            level: levelOfRisk(first.severity),
            check: first.check,
            count: group.length,
          },
        ]
      : [];
  });

/** Everything the Incidents page shows for a date range. */
export async function getIncidentReport(period: Period): Promise<ApiResult<IncidentReport>> {
  const now = await getNow();
  const since = loadFrom(period, now);
  const [threats, intents, graph] = await Promise.all([
    getThreatsSince(since.previousStart, since.start),
    getIntentsSince("all", since.start),
    getActivityGraph(period),
  ]);
  if (!threats.ok) return threats;
  if (!intents.ok) return intents;

  const startOf = ({ startedAt }: { startedAt: string }) => Date.parse(startedAt);
  const times = timesOfAny(period, now, [
    ...threats.data.items.map(({ time }) => time),
    ...intents.data.items.map(startOf),
  ]);
  const started = intents.data.items.filter((intent) => isWithin(times, startOf(intent)));
  const current = threats.data.items.filter(({ time }) => isWithin(times, time));
  const byAgent = groupThreats(
    current.filter((threat) => agentsOf(threat).includes(threat.from)),
    ({ from }) => from.did,
  );
  return {
    ok: true,
    receivedAt: now,
    data: {
      total: current.length,
      previousTotal: threats.data.items.filter(({ time }) => time < times.start).length,
      intents: started.length,
      intentsWithIncident: started.filter(({ threatDetected }) => threatDetected).length,
      bySeverity: severityCounts(current),
      agentsWithIncidents: byAgent.length,
      agentsThatRan: graph.ok ? graph.data.agents.length : null,
      topAgentsIncidents: byAgent.slice(0, 5).reduce((sum, [, group]) => sum + group.length, 0),
      codes: toErrorCodes(current),
      latest: current.slice(0, MAX_ROWS).map((threat) => toIncident(threat, now)),
    },
  };
}
