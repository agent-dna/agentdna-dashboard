import "server-only";

import { cache } from "react";
import { z } from "zod";

import { apiGet } from "@/lib/api/client";
import { getAllPages, listOf } from "@/lib/api/pages";
import type { ApiResult } from "@/lib/api/types";

/*
 * An "app" on the Apps page is what the API calls a resource: an address that agents' tools call, with a
 * trust status. Its ID is its base URL. All counts are over all time; the API has none per date range.
 */

const trustSchema = z.enum(["Unreviewed", "Flagged", "Trusted"]);
const statusSchema = z.enum(["active", "flagged", "compromised"]);

const appSchema = z
  .object({
    resourceID: z.string(),
    name: z.string(),
    trustStatus: trustSchema,
    intentCount: z.number(),
    credentialCount: z.number(),
  })
  .transform(({ resourceID, name, trustStatus, ...counts }) => ({
    id: resourceID,
    name: name || hostOf(resourceID),
    host: hostOf(resourceID),
    trust: trustStatus,
    ...counts,
  }));

const usedCredentialSchema = z.object({
  credentialID: z.string(),
  authMethod: z.string(),
  /** Intents in which it was used for this app. */
  intentCount: z.number(),
  status: statusSchema,
});

const summarySchema = z.object({
  credentialID: z.string(),
  userCount: z.number(),
  agentCount: z.number(),
  lastUsedAt: z.string().nullable(),
});

const actorSchema = z.object({ did: z.string(), name: z.string() });
const actorsSchema = z.object({ agents: listOf(actorSchema) });

export type AppListItem = z.infer<typeof appSchema>;
export type AppTrust = z.infer<typeof trustSchema>;
export type CredentialStatus = z.infer<typeof statusSchema>;

export type Credential = {
  /** The credential's hash: its ID, not the secret. */
  id: string;
  method: string;
  status: CredentialStatus;
  /** Intents in which it was used for this app. */
  intents: number;
  /** Of the credential everywhere, not only for this app. `null` when the API doesn't show it to the viewer. */
  usage: { agents: number; people: number; lastUsedAt: string | null } | null;
  /** Agents that present it. `null` when only their number is known. */
  agents: { did: string; name: string }[] | null;
};

export type AppDetail = AppListItem & { credentials: Credential[] };

/** Names of the agents take one request per credential, so only the most used ones get them. */
const WITH_AGENT_NAMES = 20;
const PAGE_SIZE = 100;

/** "https://api.stripe.com/" → "api.stripe.com" */
function hostOf(url: string) {
  return url.replace(/^[a-z]+:\/\//i, "").replace(/\/+$/, "") || url;
}

/** Every app agents' tools called. */
export const getApps = cache(async (): Promise<ApiResult<AppListItem[]>> => {
  const result = await getAllPages("/resources-list", "resourcesList", appSchema, {
    idOf: ({ id }) => id,
  });
  return result.ok ? { ...result, data: result.data.items } : result;
});

/** One app with the credentials used for it. `not_found` when there is no such app. */
export const getApp = cache(async (id: string): Promise<ApiResult<AppDetail>> => {
  const getPage = (page: number) =>
    apiGet(
      "/resource-info",
      { resourceID: id, credentialsPage: page, credentialsPageSize: PAGE_SIZE, intentsPageSize: 1 },
      z
        .object({
          credentials: z.object({ totalPages: z.number(), list: listOf(usedCredentialSchema) }),
        })
        .and(appSchema),
    );
  const [first, summaries] = await Promise.all([
    getPage(1),
    getAllPages("/credentials-list", "credentialsList", summarySchema, {
      idOf: ({ credentialID }) => credentialID,
    }),
  ]);
  if (!first.ok) return first;

  const used = [...first.data.credentials.list];
  for (let page = 2; page <= first.data.credentials.totalPages; page++) {
    const next = await getPage(page);
    if (!next.ok) return next;
    used.push(...next.data.credentials.list);
  }

  const agents = await Promise.all(
    used
      .slice(0, WITH_AGENT_NAMES)
      .map(({ credentialID }) =>
        apiGet("/credential-info", { credentialID, intentsPageSize: 1 }, actorsSchema),
      ),
  );
  const summaryOf = new Map(
    summaries.ok ? summaries.data.items.map((item) => [item.credentialID, item]) : [],
  );
  const { credentials: _, ...app } = first.data;
  return {
    ...first,
    data: {
      ...app,
      credentials: used.map((credential, index) => {
        const summary = summaryOf.get(credential.credentialID);
        const named = agents[index];
        return {
          id: credential.credentialID,
          method: methodName(credential.authMethod),
          status: credential.status,
          intents: credential.intentCount,
          usage: summary
            ? {
                agents: summary.agentCount,
                people: summary.userCount,
                lastUsedAt: summary.lastUsedAt,
              }
            : null,
          agents: named?.ok ? named.data.agents : null,
        };
      }),
    },
  };
});

const methodNames: Record<string, string> = {
  api_key: "API key",
  basic: "Basic auth",
  bearer: "Bearer token",
  none: "No auth",
  oauth2: "OAuth 2.0",
};

/** "api_key" → "API key". Unknown methods stay as the API sends them. */
const methodName = (method: string) => methodNames[method.toLowerCase()] ?? (method || "Unknown");
