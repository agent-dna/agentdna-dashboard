import "server-only";

import { cache } from "react";
import { z } from "zod";

import { getAllPages } from "@/lib/api/pages";
import { realDid } from "@/lib/format";

const agentRecordSchema = z.object({
  agentID: z.string(),
  agentName: z.string(),
  createdAt: z.string(),
  /** DID of the person who deployed it. Empty when nobody is recorded. */
  deployer: z.string().transform(realDid),
  policy: z.string(),
  /** Since it was created, not per date range. */
  totalInteractions: z.number(),
  totalThreats: z.number(),
  /** Share of its interactions without an incident, in percent. */
  score: z.number(),
});

const toolRecordSchema = z.object({
  toolDID: z.string(),
  toolName: z.string(),
  /** Since it was registered, not per date range. */
  totalInteractions: z.number(),
  totalThreats: z.number(),
  totalIntents: z.number(),
  score: z.number(),
});

export type AgentRecord = z.infer<typeof agentRecordSchema>;
export type ToolRecord = z.infer<typeof toolRecordSchema>;

/** Every agent the signed-in person may see. */
export const getAgentRecords = cache(() =>
  getAllPages("/agents-list", "agentsList", agentRecordSchema, { idOf: ({ agentID }) => agentID }),
);

/** Every tool. The API calls them tools and apps: they are the same records. */
export const getToolRecords = cache(() =>
  getAllPages("/tools-list", "toolsList", toolRecordSchema, { idOf: ({ toolDID }) => toolDID }),
);
