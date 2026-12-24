import "server-only";

import { z } from "zod";

import { apiGet } from "@/lib/api/client";
import { listOf as list } from "@/lib/api/pages";
import type { ApiResult } from "@/lib/api/types";
import { env } from "@/env";
import type { IntentFlow } from "@/lib/intent-page/flow";
import { toIntentFlow } from "@/lib/intent-page/from-api";

/** Names come as `checkType` and `keyHash`, or as they are stored: `check_type` and `key_hash`. */
const checkSchema = z
  .object({
    checkType: z.string().optional(),
    check_type: z.string().optional(),
    status: z.string(),
    message: z.string().nullish(),
  })
  .transform((check) => ({
    type: check.checkType ?? check.check_type ?? "",
    status: check.status,
    message: check.message ?? "",
  }));

const resInfoSchema = z
  .object({
    name: z.string().nullish(),
    keyHash: z.string().optional(),
    key_hash: z.string().optional(),
  })
  .nullish()
  .transform((info) => ({
    name: info?.name ?? "",
    keyHash: info?.keyHash ?? info?.key_hash ?? "",
  }));

const evidenceSchema = z.object({
  /** `client_out`: the caller sent it. `server_in`: the receiver got it. `server_out`: the receiver's own onward call. */
  source: z.string(),
  destination: z.string(),
  authMethod: z.string(),
  credentialID: z.string(),
  identityID: z.string().nullish(),
  identityName: z.string().nullish(),
  authStatus: z.string(),
  keyVersion: z.string(),
  observedAt: z.string(),
  checks: list(checkSchema),
  /** The MCP or gateway that saw the request. Empty when unknown. */
  resInfo: resInfoSchema,
});

const interactionSchema = z.object({
  interactionID: z.string(),
  from: z.string(),
  fromName: z.string(),
  to: z.string(),
  toName: z.string(),
  type: z.string(),
  threat: z.boolean(),
  time: z.iso.datetime({ offset: true }),
  message: z.string(),
  signature: z.string(),
  warnings: list(z.object({ code: z.number(), title: z.string(), severity: z.string() })),
  authEvidence: list(evidenceSchema),
  /** The stored envelope as it is, so its keys vary. */
  rawData: z
    .record(z.string(), z.unknown())
    .nullish()
    .transform((raw) => raw ?? {}),
});

const intentInfoSchema = z.object({
  intentID: z.string(),
  initiatorDID: z.string(),
  initiatorName: z.string(),
  status: z.string(),
  reviewStatus: z.string(),
  runtimeSeconds: z.number(),
  apps: list(z.object({ did: z.string(), name: z.string() })),
  resources: list(
    z.object({
      resourceID: z.string(),
      name: z.string(),
      trustStatus: z.string(),
      urls: list(z.string()),
    }),
  ),
  interactions: list(interactionSchema),
});

export type Evidence = z.infer<typeof evidenceSchema>;
export type Interaction = z.infer<typeof interactionSchema>;
export type IntentInfo = z.infer<typeof intentInfoSchema>;

export function getIntentInfo(intentID: string) {
  return apiGet("/intent-info", { intentID }, intentInfoSchema);
}

/** Everything the intent page shows. */
export async function getIntentPage(intentID: string): Promise<ApiResult<IntentFlow>> {
  const result = await getIntentInfo(intentID);
  return result.ok ? { ...result, data: toIntentFlow(result.data, env.ADNA_GATEWAY_DID) } : result;
}
