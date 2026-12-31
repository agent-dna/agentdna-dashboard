import "server-only";

import { cache } from "react";
import { z } from "zod";

import { apiGet } from "@/lib/api/client";
import { listOf } from "@/lib/api/pages";
import type { ApiResult } from "@/lib/api/types";
import { realDid } from "@/lib/format";
import type { Period } from "@/lib/routes";

/** These endpoints take any page size. */
const EVERYTHING = 100_000;

const edgeSchema = z.object({
  from: z.string(),
  to: z.string(),
  count: z.number(),
  elevated: z.number(),
  flagged: z.number(),
  lastAt: z.string(),
});

const graphSchema = z.object({
  /** Agents that took part in an intent. */
  agents: listOf(z.object({ agentDID: z.string(), agentName: z.string(), revoked: z.boolean() })),
  /** Apps that were called. */
  apps: listOf(z.object({ appDID: z.string(), appName: z.string() })),
  /** Calls from agents to apps. */
  agentAppEdges: listOf(edgeSchema),
});

const activeUserSchema = z.object({
  userDID: z.string(),
  userName: z.string(),
  email: z.string(),
  lastActiveAt: z.string(),
  /** Calls from the person to agents. */
  agentEdges: listOf(edgeSchema),
});

const pathSchema = z.object({
  user: z.object({ did: z.string(), name: z.string() }),
  agent: z.object({ did: z.string(), name: z.string() }),
  app: z.object({ did: z.string(), name: z.string() }).nullable(),
  interactionsCount: z.number(),
});

export type ActivityEdge = z.infer<typeof edgeSchema>;
export type ActivityGraph = z.infer<typeof graphSchema>;
export type ActiveUser = z.infer<typeof activeUserSchema>;
export type ActivityPath = z.infer<typeof pathSchema>;

const daysSchema = z.object({ from: z.string().nullish(), to: z.string().nullish() });

/**
 * GET from one of the `/observability-…` endpoints. An API that can't take two dates ignores them and
 * answers for the last 24 hours. One that can repeats them in its answer, so anything else is refused.
 */
export async function getObserved<T>(
  path: `/observability-${string}`,
  period: Period,
  query: Record<string, string | number | undefined>,
  schema: z.ZodType<T>,
): Promise<ApiResult<T>> {
  const result = await apiGet(path, { ...query, ...period }, z.intersection(schema, daysSchema));
  if (!result.ok || !("from" in period)) return result;
  const { from, to } = result.data;
  return from === period.from && to === period.to ? result : { ok: false, error: "no_dates" };
}

/** Which agents called which apps. `cache`: several parts of one page ask for it. */
export const getActivityGraph = cache((period: Period) =>
  getObserved("/observability-graph", period, {}, graphSchema),
);

/** People who started something, one entry per DID, and the agents they called. */
export const getActiveUsers = cache(async (period: Period): Promise<ApiResult<ActiveUser[]>> => {
  const result = await getObserved(
    "/observability-users",
    period,
    { pageSize: EVERYTHING },
    z.object({ usersList: listOf(activeUserSchema) }),
  );
  return result.ok
    ? { ...result, data: result.data.usersList.filter(({ userDID }) => realDid(userDID)) }
    : result;
});

/** Every combination of person, first agent and app, over all intents. */
export const getActivityPaths = cache(
  async (period: Period): Promise<ApiResult<ActivityPath[]>> => {
    const result = await getObserved(
      "/observability-paths",
      period,
      { pageSize: EVERYTHING },
      z.object({ pathsList: listOf(pathSchema) }),
    );
    return result.ok ? { ...result, data: result.data.pathsList } : result;
  },
);
