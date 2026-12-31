import "server-only";

import { z } from "zod";

import { getObserved } from "@/lib/api/activity";
import { listOf } from "@/lib/api/pages";
import type { ApiResult } from "@/lib/api/types";
import type { UserDetail } from "@/lib/api/users";
import { shortenId } from "@/lib/format";
import type { Period } from "@/lib/routes";

type Named = { id: string; name: string };

/** Agents and apps that worked on the same intent. */
export type Combo = {
  id: string;
  agents: Named[];
  /** The first agent handed the work to the second. Otherwise their order isn't known. */
  isHandOver: boolean;
  apps: Named[];
  intents: number;
};

export type Combos = {
  /** Most intents first. Every intent is in exactly one. */
  items: Combo[];
  intents: number;
  /** Only intents with the agents they call the most were read. */
  isPartial: boolean;
};

const intentsSchema = z.object({
  intentsList: listOf(
    z.object({
      intentID: z.string(),
      agents: listOf(z.object({ did: z.string(), name: z.string() })),
      appCalls: listOf(z.object({ appDID: z.string() })),
    }),
  ),
});
export type ComboIntent = z.infer<typeof intentsSchema>["intentsList"][number];

/** The API lists intents per agent, so each agent is a request. */
const MAX_AGENTS = 10;
/** The endpoint takes any page size. */
const EVERYTHING = 100_000;

/** Which agents and apps one person's intents used together. */
export async function getCombos(
  { user, apps }: Pick<UserDetail, "user" | "apps">,
  range: Period,
): Promise<ApiResult<Combos>> {
  const called = user.agents.toSorted((a, b) => b.calls - a.calls);
  const results = await Promise.all(
    called
      .slice(0, MAX_AGENTS)
      .map(({ id }) =>
        getObserved(
          "/observability-intents",
          range,
          { email: user.email, agentDID: id, pageSize: EVERYTHING },
          intentsSchema,
        ),
      ),
  );
  const intents: ComboIntent[] = [];
  for (const result of results) {
    if (!result.ok) return result;
    intents.push(...result.data.intentsList);
  }
  return {
    ok: true,
    receivedAt: Math.max(0, ...results.map((result) => (result.ok ? result.receivedAt : 0))),
    data: {
      ...toCombos(
        intents,
        new Set(called.map(({ id }) => id)),
        new Map(apps.map(({ id, name }) => [id, name])),
      ),
      isPartial: called.length > MAX_AGENTS,
    },
  };
}

/**
 * `called`: the agents this person calls themselves. The API doesn't say who handed the work to whom,
 * but an agent they never call can only have got it from the one they do.
 */
export function toCombos(
  intents: readonly ComboIntent[],
  called: ReadonlySet<string>,
  appNames: ReadonlyMap<string, string>,
): Omit<Combos, "isPartial"> {
  const combos = new Map<string, Combo>();
  // The same intent is listed for each of its agents.
  const unique = new Map(intents.map((intent) => [intent.intentID, intent]));

  for (const intent of unique.values()) {
    const agents = intent.agents
      .map(({ did, name }) => ({ id: did, name: name || shortenId(did) }))
      .sort(
        (a, b) =>
          Number(called.has(b.id)) - Number(called.has(a.id)) || a.name.localeCompare(b.name),
      );
    const apps = [...new Set(intent.appCalls.map(({ appDID }) => appDID))]
      .map((id) => ({ id, name: appNames.get(id) || shortenId(id) }))
      .sort((a, b) => a.name.localeCompare(b.name));
    const id = [agents, apps].map((list) => list.map((item) => item.id).join(" ")).join("|");
    const known = combos.get(id);
    if (known) known.intents += 1;
    else
      combos.set(id, {
        id,
        agents,
        isHandOver:
          agents.length === 2 && agents.filter((agent) => called.has(agent.id)).length === 1,
        apps,
        intents: 1,
      });
  }
  return {
    items: [...combos.values()].sort((a, b) => b.intents - a.intents),
    intents: unique.size,
  };
}
