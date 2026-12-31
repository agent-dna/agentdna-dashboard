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
/** All time has no period before it to compare with. */
export const periodKeys = [...rangeKeys, "all"] as const;
export type PeriodKey = (typeof periodKeys)[number];

/** Keys of the prototype's `SORTS` in `agents.js`. */
export type AgentSort = "interactions" | "incidents" | "rate" | "name";
export type AgentsView = "table" | "cards";

/** A calendar day, `YYYY-MM-DD`. */
export type IsoDay = `${number}-${number}-${number}`;

/** What a page's date range can be: a preset, all time, or two days, both included. */
export type Period = { range: PeriodKey } | { from: IsoDay; to: IsoDay };

export type HomeQuery =
  | {
      /** All time when left out. */
      range?: PeriodKey;
      from?: never;
      to?: never;
      /** `incidents`: the Agents card opens in "Most incidents" mode (saved view). */
      agents?: "incidents";
    }
  | { range?: never; from: IsoDay; to: IsoDay; agents?: "incidents" };

export type IntentsQuery = { filter?: IntentFilter };

/** The Agents list state. The detail page gets the same query so Previous/Next walk the filtered list. */
export type AgentsQuery = {
  range?: Period;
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

/** All time is every page's default, so it is left out. */
const periodParams = (period?: Period): Params =>
  period && "range" in period && period.range === "all" ? {} : { ...period };

const segment = (id: string) => encodeURIComponent(id);

export function homeHref(query: HomeQuery = {}): Route {
  const range = query.range === "all" ? undefined : query.range;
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

function agentsParams(query: AgentsQuery): Params {
  const { range, q, sort, team, inc, noowner, view } = query;
  return { ...periodParams(range), q, sort, team, inc, noowner, view };
}

export function agentsHref(query: AgentsQuery = {}): Route {
  return href("/agents", agentsParams(query));
}

export function agentHref(id: string, query: AgentsQuery = {}): Route {
  return href(`/agents/${segment(id)}`, agentsParams(query));
}

export function rangeHref(page: RangePage, range: Period): Route {
  return href(page, periodParams(range));
}

/** The page at `path` and `search` with another date range. The rest of its query stays. */
export function withPeriod({ path, search }: { path: string; search: string }, period: Period) {
  const params = new URLSearchParams(search);
  for (const key of ["range", "from", "to"]) params.delete(key);
  for (const [key, value] of Object.entries(periodParams(period))) params.set(key, String(value));
  const query = params.toString();
  return (query ? `${path}?${query}` : path) as Route;
}

/** The Tools and Users detail pages keep the list's range, so Back returns to the same one. */
export function toolHref(name: string, range?: Period): Route {
  return href(`/tools/${segment(name)}`, periodParams(range));
}

export function userHref(id: string, range?: Period): Route {
  return href(`/users/${segment(id)}`, periodParams(range));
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
