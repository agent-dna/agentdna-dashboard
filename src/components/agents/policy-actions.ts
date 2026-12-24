"use server";

import { z } from "zod";

import { apiGet } from "@/lib/api/client";
import { listOf } from "@/lib/api/pages";

const id = z.string().min(1).max(2000);

export type PolicyUpload = { id: string; uploadedAt: string };

/** Every version of an agent's policy, newest first, or `null` when the history can't be read. */
export async function loadPolicyHistory(agentDID: string): Promise<PolicyUpload[] | null> {
  const result = await apiGet(
    "/agent-policy-history",
    { agentDID: id.parse(agentDID) },
    z.object({ history: listOf(z.object({ updateID: z.string(), time: z.number() })) }),
  );
  if (!result.ok) return null;
  return result.data.history
    .toSorted((a, b) => b.time - a.time)
    .map(({ updateID, time }) => ({
      id: updateID,
      uploadedAt: new Date(time * 1000).toISOString(),
    }));
}

/** The text of one version, or `null` when it can't be read. */
export async function loadPolicyVersion(agentDID: string, updateID: string) {
  const result = await apiGet(
    "/agent-policy-update",
    { agentDID: id.parse(agentDID), updateID: id.parse(updateID) },
    z.object({ policy: z.string() }),
  );
  return result.ok ? result.data.policy : null;
}
