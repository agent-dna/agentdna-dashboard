import "server-only";

import { cache } from "react";
import { z } from "zod";

import { apiGet } from "@/lib/api/client";
import { getAllPages, listOf as list } from "@/lib/api/pages";

/** The only filters the API accepts. `threats`: at least one incident. `safe`: none. */
export const intentFilters = ["all", "threats", "safe"] as const;
export type IntentFilter = (typeof intentFilters)[number];

// Only the fields the UI uses. The API sends more: add them here when a screen needs them.
export const intentSchema = z
  .object({
    intentID: z.string(),
    titleFull: z.string(),
    status: z.string(),
    threatCount: z.number(),
    threatDetected: z.boolean(),
    warnings: list(z.object({ code: z.number(), title: z.string(), severity: z.string() })),
    apps: list(z.object({ did: z.string(), name: z.string() })),
    agentsCount: z.number(),
    interactionsCount: z.number(),
    initiatorDID: z.string(),
    initiatorName: z.string(),
    startedAt: z.iso.datetime({ offset: true }),
    /** `null` before the first interaction. */
    lastInteractionAt: z.iso.datetime({ offset: true }).nullable(),
  })
  .transform((intent) => ({
    ...intent,
    lastInteractionAt: intent.lastInteractionAt ?? intent.startedAt,
  }));

const intentListSchema = z.object({
  /** Intents per filter. Not affected by the page or filter asked for. */
  counts: z.object({ all: z.number(), threats: z.number(), safe: z.number() }),
  intentsList: list(intentSchema),
  page: z.number(),
  pageSize: z.number(),
  /** Intents that match the filter, over all pages. */
  total: z.number(),
});

export type Intent = z.infer<typeof intentSchema>;
export type IntentList = z.infer<typeof intentListSchema>;

export function getIntentList({ page, filter }: { page: number; filter: IntentFilter }) {
  return apiGet("/intent-list", filter === "all" ? { page } : { page, filter }, intentListSchema);
}

/** Every intent started since `since` (epoch ms), newest first. */
export const getIntentsSince = cache((filter: IntentFilter, since: number) =>
  getAllPages("/intent-list", "intentsList", intentSchema, {
    idOf: ({ intentID }) => intentID,
    query: filter === "all" ? {} : { filter },
    isOld: (intent) => Date.parse(intent.startedAt) < since,
  }),
);

/** Every intent an agent took part in, started since `since` (epoch ms), newest first. */
export const getAgentIntentsSince = cache((agentDID: string, since: number) =>
  getAllPages("/agent-intents", "intentsList", intentSchema, {
    idOf: ({ intentID }) => intentID,
    query: { agentDID },
    isOld: (intent) => Date.parse(intent.startedAt) < since,
  }),
);
