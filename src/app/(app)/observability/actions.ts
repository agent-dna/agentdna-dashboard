"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { type FlowQuery, getAgentFlow, getRuns, type RunsQuery } from "@/lib/api/observability";
import { rangeKeys } from "@/lib/routes";

const id = z.string().min(1).max(500);
const range = z.enum(rangeKeys);

const flowSchema = z.union([
  z.object({
    range,
    agentId: id,
    peerId: id.optional(),
    userId: id,
    appId: id.optional(),
  }),
  z.object({
    range,
    agentId: id,
    peerId: id.optional(),
    userId: z.undefined().optional(),
    appId: id,
  }),
]);
const runsSchema = z.object({
  range,
  userId: id,
  agentId: id,
  peerId: id.optional(),
  appId: id.optional(),
});

/** The agents that worked with the picked one. The API decides what the viewer may see. */
export async function loadFlow(query: FlowQuery) {
  const result = await getAgentFlow(flowSchema.parse(query));
  if (!result.ok && result.error === "unauthorized") redirect("/login");
  return result;
}

/** The intents of the picked path. */
export async function loadRuns(query: RunsQuery) {
  const result = await getRuns(runsSchema.parse(query));
  if (!result.ok && result.error === "unauthorized") redirect("/login");
  return result;
}
