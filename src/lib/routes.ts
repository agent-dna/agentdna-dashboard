import type { Route } from "next";

import type { IntentFilter } from "@/lib/api/intents";

/**
 * Every in-app URL is built here (architecture §1, §6). Typed routes reject strings that aren't
 * literals, so this is the only file allowed to use `as Route`: one place keeps the casts in sight.
 * Parameters left out are left out of the URL; the page applies its own default.
 */

/** Preset date ranges. */
export const rangeKeys = ["24h", "7d", "30d"] as const;
export type RangeKey = (typeof rangeKeys)[number];
/** Home and the page of one agent also have all time, which has no period before it to compare with. */
export const agentRangeKeys = [...rangeKeys, "all"] as const;
export type AgentRangeKey = (typeof agentRangeKeys)[number];
/** The range for a page without all time. That page then uses its default. */
export const presetRange = (range: AgentRangeKey) => (range === "all" ? undefined : range);

/** Keys of the prototype's `SORTS` in `agents.js`. */
export type AgentSort = "interactions" | "incidents" | "rate" | "name";
export type AgentsView = "table" | "cards";

/** A calendar day, `YYYY-MM-DD`. */
export type IsoDay = `${number}-${number}-${number}`;

export type HomeQuery =
  | {
      /** All time when left out. */
      range?: AgentRangeKey;
      from?: never;
      to?: never;
      /** `incidents`: the Agents card opens in "Most incidents" mode (saved view). */
      agents?: "incidents";
    }
  | { range?: never; from: IsoDay; to: IsoDay; agents?: "incidents" };

export type IntentsQuery = { filter?: IntentFilter };

/** The Agents list state. The detail page gets the same query so Previous/Next walk the filtered list. */
export type AgentsQuery = {
  range?: RangeKey;
  q?: string;
  sort?: AgentSort;
  /** One or more teams; repeated as `team=…&team=…`. */
  team?: readonly string[];
  /** Only agents with incidents. */
  inc?: boolean;
  /** Only agents without an owner. */
  noowner?: boolean;
  view?: AgentsView;
};

/** Screens whose only URL state is the date range. */
export type RangePage = "/incidents" | "/tools" | "/users";

export type AskQuery = { q?: string };

type Params = Record<string, string | readonly string[] | boolean | undefined>;

/** `path` plus the given params, in the given order. Empty strings, `false` and `undefined` are left out. */
function href(path: string, params: Params = {}): Route {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === false || value === "") continue;
    if (value === true) search.append(key, "1");
    else if (typeof value === "string") search.append(key, value);
    else for (const item of value) search.append(key, item);
  }
  const query = search.toString();
  return (query ? `${path}?${query}` : path) as Route;
}

const segment = (id: string) => encodeURIComponent(id);

export function homeHref(query: HomeQuery = {}): Route {
  const range = query.range && presetRange(query.range);
  return href("/", { range, from: query.from, to: query.to, agents: query.agents });
}

export function intentsHref(query: IntentsQuery = {}): Route {
  return href("/intents", { filter: query.filter });
}

/** `from`: the page it was opened from, with its query. The intent's way back goes there. */
export function intentHref(id: string, from?: string): Route {
  return href(`/intents/${segment(id)}`, { from });
}

const originSections = {
  incidents: "Incidents",
  agents: "Agents",
  tools: "Services",
  users: "Users",
} as const;

export type IntentOrigin = {
  href: Route;
  /** The section in the sidebar. */
  section: { label: string; href: Route };
  /** The agent, service or user whose page it was. */
  id?: string;
};

/** Where an intent was opened from. Only pages that list intents count, so the link never leaves the app. */
export function parseIntentOrigin(from: string | string[] | null | undefined) {
  if (typeof from !== "string") return undefined;
  const [, key, id] =
    /^\/(incidents|agents|tools|users)(?:\/([^/?#\\]+))?(?:\?[^#\\]*)?$/.exec(from) ?? [];
  if (!key) return undefined;
  const origin: IntentOrigin = {
    href: from as Route,
    section: {
      label: originSections[key as keyof typeof originSections],
      href: `/${key}` as Route,
    },
  };
  if (!id) return origin;
  try {
    return { ...origin, id: decodeURIComponent(id) };
  } catch {
    return undefined;
  }
}

type AgentQuery = Omit<AgentsQuery, "range"> & { range?: AgentRangeKey };

function agentsParams(query: AgentQuery): Params {
  const { range, q, sort, team, inc, noowner, view } = query;
  return { range, q, sort, team, inc, noowner, view };
}

export function agentsHref(query: AgentsQuery = {}): Route {
  return href("/agents", agentsParams(query));
}

export function agentHref(id: string, query: AgentQuery = {}): Route {
  return href(`/agents/${segment(id)}`, agentsParams(query));
}

export function rangeHref(page: RangePage, range: RangeKey): Route {
  return href(page, { range });
}

/** The Tools and Users detail pages keep the list's range, so Back returns to the same one. */
export function toolHref(name: string, range?: RangeKey): Route {
  return href(`/tools/${segment(name)}`, { range });
}

export function userHref(id: string, range?: RangeKey): Route {
  return href(`/users/${segment(id)}`, { range });
}

/** `q` fills in the list's search. */
export function appsHref(query: { q?: string } = {}): Route {
  return href("/apps", query);
}

export function appHref(name: string): Route {
  return href(`/apps/${segment(name)}`);
}

export function approvalHref(id: string): Route {
  return href(`/approvals/${segment(id)}`);
}

export function askHref(query: AskQuery = {}): Route {
  return href("/ask", { q: query.q });
}
