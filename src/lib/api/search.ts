import "server-only";

import type { Route } from "next";
import { z } from "zod";

import { getAccount } from "@/lib/api/account";
import { apiGet } from "@/lib/api/client";
import { getIntentList } from "@/lib/api/intents";
import { listOf } from "@/lib/api/pages";
import { getPeople } from "@/lib/api/people";
import type { ApiResult } from "@/lib/api/types";
import { shortenId } from "@/lib/format";
import { agentHref, intentHref, toolHref, userHref } from "@/lib/routes";

export type SearchResult = {
  group: "Intents" | "Agents" | "Services" | "Users";
  /** Unique within the group. Names are not. */
  id: string;
  label: string;
  detail: string;
  href: Route;
};

const hitSchema = z.object({ did: z.string(), name: z.string() });
const searchSchema = z.object({
  agents: listOf(hitSchema),
  apps: listOf(hitSchema),
  intents: listOf(z.object({ intentID: z.string(), status: z.string() })),
});

const PER_GROUP = 5;

/**
 * Finds agents, tools and users by name for the ⌘K search, and an intent by its exact ID: the API can't
 * search prompts. An empty query returns the latest intents.
 */
export async function search(query: string): Promise<ApiResult<SearchResult[]>> {
  const text = query.trim();
  if (!text) {
    const latest = await getIntentList({ page: 1, filter: "all" });
    if (!latest.ok) return latest;
    return {
      ...latest,
      data: latest.data.intentsList.slice(0, 3).map((intent) => ({
        group: "Intents",
        id: intent.intentID,
        label: intent.titleFull ? `“${intent.titleFull}”` : shortenId(intent.intentID),
        detail: intent.initiatorName,
        href: intentHref(intent.intentID),
      })),
    };
  }

  const [hits, people, account] = await Promise.all([
    apiGet("/search", { q: text }, searchSchema),
    getPeople(),
    getAccount(),
  ]);
  if (!hits.ok) return hits;
  const { agents, apps, intents } = hits.data;
  // Only admins may open somebody else's page.
  const users =
    people.ok && account.ok
      ? people.data.filter(({ email }) => account.data.is_admin || email === account.data.email)
      : [];

  const results: SearchResult[] = [
    ...intents.map(({ intentID, status }) => ({
      group: "Intents" as const,
      id: intentID,
      label: shortenId(intentID),
      detail: status,
      href: intentHref(intentID),
    })),
    ...agents.slice(0, PER_GROUP).map(({ did, name }) => ({
      group: "Agents" as const,
      id: did,
      label: name || shortenId(did),
      detail: shortenId(did),
      href: agentHref(did),
    })),
    ...apps.slice(0, PER_GROUP).map(({ did, name }) => ({
      group: "Services" as const,
      id: did,
      label: name || shortenId(did),
      detail: shortenId(did),
      href: toolHref(did),
    })),
    ...users
      .filter(({ userName, email }) =>
        `${userName} ${email}`.toLowerCase().includes(text.toLowerCase()),
      )
      .slice(0, PER_GROUP)
      .map(({ name, email, userID }) => ({
        group: "Users" as const,
        id: email,
        label: name,
        detail: email,
        href: userHref(userID || email),
      })),
  ];
  return { ...hits, data: results };
}
