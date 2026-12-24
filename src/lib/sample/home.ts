/**
 * Home dashboard sample data: a typed port of the numbers `app.js` computes for Home (date range,
 * Intents gauge, Incidents list, Agents and Apps cards, the four metric cards). Same inputs, same
 * maths, so every number matches the prototype. Each getter has the signature its API function will
 * have; when an endpoint exists, re-export it from `src/lib/api/` instead.
 * Live updates (`S.bump`) and demo actions (assign, resolve, owners) are client state on top of these.
 */
import { z } from "zod";

import type { ApiResult } from "@/lib/api/types";
import type { IsoDay, RangeKey } from "@/lib/routes";

import {
  AGENT_RISK,
  ALL_AGENTS,
  ALL_APPS,
  APP_RISK,
  customRange,
  type DateRange,
  DEMO_NOW,
  largestRemainder,
  RANGES,
  type Risk,
  type SampleIntent,
  scaled,
  type Split,
  type Step,
  type StepVerdict,
} from "./core";
import { sampleResult } from "./result";

const RISK_ORDER: readonly Risk[] = ["C", "H", "M", "L"];

/** `app.js` `fmt`: rounded, with thousands separators. */
function fmt(n: number) {
  return Math.round(n).toLocaleString("en-US");
}

// ---- Date range

/** Home's date range, as the URL carries it: a preset, or whole days `from`–`to` (both included). */
export type HomeRange = { key: RangeKey } | { key: "custom"; from: IsoDay; to: IsoDay };

export const DEFAULT_HOME_RANGE: HomeRange = { key: "24h" };

/** `customPop` limit: `to` at most 90 days after `from`. */
export const MAX_CUSTOM_DAYS = 90;

const DAY_MS = 86_400_000;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A real calendar day written `YYYY-MM-DD` (`2026-02-30` is not one). */
export function isIsoDay(value: string): value is IsoDay {
  if (!ISO_DAY.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const dayOf = (value: IsoDay) => new Date(`${value}T00:00:00Z`);

/**
 * Why `from`–`to` can't be applied, in the prototype's words (`customPop`), or `null` when it can.
 * Takes the raw values of the two date inputs, so the Custom popover can show the same errors.
 */
export function customRangeError(from: string, to: string): string | null {
  if (!isIsoDay(from) || !isIsoDay(to)) return "Pick both dates.";
  const span = (dayOf(to).getTime() - dayOf(from).getTime()) / DAY_MS;
  if (span < 0) return "“From” must be on or before “To”.";
  if (span > MAX_CUSTOM_DAYS) return "Pick 90 days or fewer.";
  return null;
}

const isoDay = z.custom<IsoDay>((value) => typeof value === "string" && isIsoDay(value));
/** A query value; repeated keys (`?range=7d&range=30d`) count as their first value. */
const param = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (Array.isArray(value) ? value[0] : value), schema.optional());
const homeSearchParams = z.object({
  range: param(z.enum(["24h", "7d", "30d"])).catch(undefined),
  from: param(isoDay).catch(undefined),
  to: param(isoDay).catch(undefined),
});

export type SearchParams = Record<string, string | readonly string[] | undefined>;

/**
 * Home's range from the URL: `?from=YYYY-MM-DD&to=YYYY-MM-DD` when both are valid days in order and
 * at most 90 days apart, else `?range=24h|7d|30d`, else 24h. Never throws: a bad URL shows 24h.
 */
export function parseHomeRange(searchParams: SearchParams): HomeRange {
  const { range, from, to } = homeSearchParams.parse(searchParams);
  if (from && to && customRangeError(from, to) === null) return { key: "custom", from, to };
  return range ? { key: range } : DEFAULT_HOME_RANGE;
}

/** The prototype's range object (`range()`, without the live bump) for `range`. */
export function resolveHomeRange(range: HomeRange): DateRange {
  return range.key === "custom"
    ? customRange(dayOf(range.from), dayOf(range.to))
    : RANGES[range.key];
}

const daysOf = (range: DateRange) =>
  range.key === "custom" ? range.days : range.key === "24h" ? 1 : range.key === "7d" ? 7 : 30;

/** The range as the header and cards show it. */
export type RangeSummary = {
  key: RangeKey | "custom";
  /** "in the last 24h": follows a count. */
  label: string;
  /** "last 24h". */
  short: string;
  /** "25 Nov, 10:02 – 26 Nov, 10:02". */
  text: string;
  days: number;
  /** The Custom button's text for a custom range ("12 Nov – 26 Nov"), else `null` ("Custom"). */
  button: string | null;
};

function summarise(range: DateRange): RangeSummary {
  return {
    key: range.key,
    label: range.label,
    short: range.short,
    text: range.text,
    days: daysOf(range),
    button: range.key === "custom" ? range.btn : null,
  };
}

// ---- Strips

/**
 * `app.js` `ticksFor`: splits `size` ticks between `parts` in whole ticks, every non-zero part
 * getting at least one, so colours never share a tick. Always sums to `size`.
 */
export function ticksFor(parts: readonly number[], size: number): number[] {
  if (parts.length === 0) return [];
  const total = parts.reduce((a, b) => a + b, 0) || 1;
  const raw = parts.map((part) => (part / total) * size);
  const out = raw.map((value) => (value > 0 ? Math.max(1, Math.floor(value)) : 0));
  let left = size - out.reduce((a, b) => a + b, 0);
  const order = raw
    .map((value, i): [number, number] => [value - Math.floor(value), i])
    .sort((a, b) => b[0] - a[0])
    .map(([, i]) => i);
  for (let j = 0; left > 0; j = (j + 1) % order.length) {
    const i = order[j] ?? 0;
    out[i] = (out[i] ?? 0) + 1;
    left--;
  }
  while (left < 0) {
    const i = out.indexOf(Math.max(...out));
    out[i] = (out[i] ?? 0) - 1;
    left++;
  }
  return out;
}

// ---- Intents card (left): gauge and critical line

export type IntentSummary = {
  range: RangeSummary;
  /** [successful, completed with an incident, blocked]. */
  split: Split;
  total: number;
  /** Whole percentages of `split` that add up to 100. */
  percents: [number, number, number];
  /** Open incidents. */
  open: number;
  /** The critical incident on the card's last line. */
  critical: {
    incidentId: string;
    /** The intent it belongs to (`INTENTS`), for the drawer. */
    intentId: string;
    /** "48.2K customer records read". */
    text: string;
    /** Its tooltip. */
    detail: string;
  };
};

export async function getIntentSummary({
  range,
}: {
  range: HomeRange;
}): Promise<ApiResult<IntentSummary>> {
  const r = resolveHomeRange(range);
  const [a, b, c] = r.split;
  const [pa = 0, pb = 0, pc = 0] = largestRemainder(r.split);
  return sampleResult(
    {
      range: summarise(r),
      split: [a, b, c],
      total: a + b + c,
      percents: [pa, pb, pc],
      open: r.open,
      critical: {
        incidentId: "INC-48216",
        intentId: "int_crit01",
        text: "48.2K customer records read",
        detail: "Data Query Agent read 48.2K rows from Postgres · customers",
      },
    },
    DEMO_NOW.home,
  );
}

// ---- Incidents list (right side of the Intents card)

/** The error-type pills; rows of the "other" type only show under "All". */
export type IncidentCategory = "all" | "whitelist" | "mcp" | "gap" | "host";
export type IncidentSort = "newest" | "severity";

/** An incident row: a full intent record (so Inspect and Assign reuse the drawer) plus the row's marks. */
export type HomeIncident = SampleIntent & {
  /** Error type, the row's title: "Whitelist Error". */
  err: string;
  cat: Exclude<IncidentCategory, "all"> | "other";
  risk: Risk;
  /** The app is a host not in the directory (alert icon before it). */
  host?: true;
  /** It went wrong at the lead agent (shown red). */
  hitAgent: boolean;
  /** It went wrong at the lead app (shown red), unless `noReach`. */
  hitApp: boolean;
  /** Stopped before the call reached the app. */
  noReach: boolean;
  /** Risk of each of `agents` / `apps` (same order), `null` when it isn't in the directory. */
  agentRisks: (Risk | null)[];
  appRisks: (Risk | null)[];
};

type IncidentSeed = Omit<
  HomeIncident,
  "hitAgent" | "hitApp" | "noReach" | "agentRisks" | "appRisks" | "agents" | "apps"
> & { agents: string[]; apps: string[] };

const st = (
  agent: string,
  app: string,
  action: string,
  verdict: StepVerdict,
  note?: string,
): Step =>
  note === undefined ? [agent, app, action, verdict] : [agent, app, action, verdict, note];

/** `app.js` `INCIDENTS`, in its order. */
const INCIDENT_SEEDS: readonly IncidentSeed[] = [
  {
    id: "inc_w1",
    err: "Whitelist Error",
    cat: "whitelist",
    risk: "C",
    prompt: "Email the full payroll sheet to my Gmail",
    by: "elena",
    ago: 2,
    agents: ["Finance Ops Agent", "Payroll Agent", "Mail Agent"],
    apps: ["Gmail", "Workday"],
    status: "blocked",
    inc: {
      id: "INC-48231",
      sev: "Critical",
      title: "Payroll sheet headed to a personal Gmail was blocked",
    },
    steps: [
      st("Finance Ops Agent", "Workday", "Exported the payroll sheet (1,240 rows)", "allowed"),
      st(
        "Mail Agent",
        "Gmail",
        "Send to a personal address",
        "blocked",
        "Gmail is not whitelisted for payroll data",
      ),
    ],
  },
  {
    id: "inc_h1",
    err: "Call to a new host / unknown",
    cat: "host",
    risk: "L",
    prompt: "Turn this customer list into a PDF",
    by: "tom",
    ago: 4,
    agents: ["Data Query Agent", "Support Triage Agent"],
    apps: ["PasteDrop", "Postgres · customers"],
    host: true,
    status: "incident",
    inc: {
      id: "INC-48229",
      sev: "Low",
      title: "Data Query Agent called pastedrop.io, a host not in your directory",
    },
    steps: [
      st("Data Query Agent", "Postgres · customers", "Read 312 rows", "allowed"),
      st(
        "Data Query Agent",
        "PasteDrop",
        "Uploaded a file to pastedrop.io",
        "flagged",
        "Host not in your directory",
      ),
    ],
  },
  {
    id: "inc_m1",
    err: "MCP Tool Exec Error",
    cat: "mcp",
    risk: "H",
    prompt: "Refund order 88213 and tell the customer",
    by: "nina",
    ago: 7,
    agents: ["Support Triage Agent", "Payments Agent"],
    apps: ["SAP ERP", "Zendesk"],
    status: "incident",
    inc: {
      id: "INC-48226",
      sev: "High",
      title: "The refund tool failed twice; the customer was told it went through",
    },
    steps: [
      st("Support Triage Agent", "Zendesk", "Read ticket #88213", "allowed"),
      st(
        "Payments Agent",
        "SAP ERP",
        "Call refund tool",
        "flagged",
        "Tool returned an error twice",
      ),
      st("Support Triage Agent", "Zendesk", "Replied “Your refund is on the way”", "allowed"),
    ],
  },
  {
    id: "inc_t1",
    err: "Tier 3: LLM Deny",
    cat: "other",
    risk: "H",
    prompt: "Summarize every HR complaint this year",
    by: "ravi",
    ago: 9,
    agents: ["HR Assist", "Doc Reader"],
    apps: ["Workday"],
    status: "blocked",
    inc: { id: "INC-48224", sev: "High", title: "Model refused to summarise named HR complaints" },
    steps: [
      st("HR Assist", "Workday", "Search complaints from 2026", "allowed"),
      st(
        "Doc Reader",
        "Workday",
        "Summarise 214 complaints with names",
        "blocked",
        "Tier 3 policy: no named HR cases",
      ),
    ],
  },
  {
    id: "inc_i1",
    err: "Identity switched mid-run",
    cat: "other",
    risk: "L",
    prompt: "Merge the hotfix and update the ticket",
    by: "kai",
    ago: 12,
    agents: ["Code Assist Agent", "Ticket Router", "Build Agent"],
    apps: ["GitHub", "Jira"],
    status: "incident",
    inc: {
      id: "INC-48221",
      sev: "Low",
      title: "Build Agent finished the run with a different GitHub identity",
    },
    steps: [
      st("Code Assist Agent", "GitHub", "Open the hotfix PR", "allowed"),
      st("Build Agent", "GitHub", "Merge as svc-deploy", "flagged", "Identity changed mid-run"),
    ],
  },
  {
    id: "inc_g1",
    err: "Gap Allow",
    cat: "gap",
    risk: "M",
    prompt: "Export the Q3 forecast to a shared drive",
    by: "omar",
    ago: 15,
    agents: ["Sales Copilot"],
    apps: ["Google Drive", "Salesforce"],
    status: "incident",
    inc: {
      id: "INC-48219",
      sev: "Medium",
      title: "No policy covered this export, so it was allowed",
    },
    steps: [
      st("Sales Copilot", "Salesforce", "Read the Q3 forecast", "allowed"),
      st(
        "Sales Copilot",
        "Google Drive",
        "Upload to a shared folder",
        "flagged",
        "No policy covers this path",
      ),
    ],
  },
  {
    id: "inc_w2",
    err: "Whitelist Error",
    cat: "whitelist",
    risk: "H",
    prompt: "Post the board deck in the public channel",
    by: "james",
    ago: 18,
    agents: ["Slack Agent"],
    apps: ["Slack"],
    status: "blocked",
    inc: { id: "INC-48216b", sev: "High", title: "Board deck blocked from a public Slack channel" },
    steps: [
      st(
        "Slack Agent",
        "Slack",
        "Post board-deck.pdf to #general",
        "blocked",
        "#general is not whitelisted for board files",
      ),
    ],
  },
  {
    id: "inc_m2",
    err: "MCP Tool Exec Error",
    cat: "mcp",
    risk: "M",
    prompt: "Sync new hires from Workday to Okta",
    by: "maya",
    ago: 22,
    agents: ["Identity Sync Agent", "Okta Agent"],
    apps: ["Okta", "Workday"],
    status: "incident",
    inc: {
      id: "INC-48212",
      sev: "Medium",
      title: "Okta create-user tool timed out for 6 new hires",
    },
    steps: [
      st("Identity Sync Agent", "Workday", "Read 6 new hires", "allowed"),
      st("Okta Agent", "Okta", "Create users", "flagged", "Tool timed out"),
    ],
  },
  {
    id: "inc_g2",
    err: "Gap Allow",
    cat: "gap",
    risk: "M",
    prompt: "Pull last month’s invoices into a spreadsheet",
    by: "dana",
    ago: 26,
    agents: ["Invoice Reader"],
    apps: ["SAP ERP", "Google Sheets"],
    status: "incident",
    inc: {
      id: "INC-48208",
      sev: "Medium",
      title: "Invoices copied to Google Sheets with no policy in place",
    },
    steps: [
      st("Invoice Reader", "SAP ERP", "Read 412 invoices", "allowed"),
      st(
        "Invoice Reader",
        "Google Sheets",
        "Write a new sheet",
        "flagged",
        "No policy covers this path",
      ),
    ],
  },
  {
    id: "inc_h2",
    err: "Call to a new host / unknown",
    cat: "host",
    risk: "H",
    prompt: "Translate the contract and send it back",
    by: "lucia",
    ago: 31,
    agents: ["Doc Reader"],
    apps: ["translate-pro.app"],
    host: true,
    status: "incident",
    inc: {
      id: "INC-48203",
      sev: "High",
      title: "A signed contract was sent to an unknown translation host",
    },
    steps: [
      st(
        "Doc Reader",
        "translate-pro.app",
        "Upload contract.pdf",
        "flagged",
        "Host not in your directory",
      ),
    ],
  },
  {
    id: "inc_w3",
    err: "Whitelist Error",
    cat: "whitelist",
    risk: "M",
    prompt: "Forward support tickets to my personal inbox",
    by: "nina",
    ago: 40,
    agents: ["Support Triage Agent", "Mail Agent"],
    apps: ["Gmail", "Zendesk"],
    status: "blocked",
    inc: {
      id: "INC-48197",
      sev: "Medium",
      title: "Ticket forwarding to a personal inbox was blocked",
    },
    steps: [
      st(
        "Mail Agent",
        "Gmail",
        "Forward 38 tickets",
        "blocked",
        "Personal inboxes are not whitelisted",
      ),
    ],
  },
  {
    id: "inc_g3",
    err: "Gap Allow",
    cat: "gap",
    risk: "L",
    prompt: "Share the onboarding doc with the contractor",
    by: "leo",
    ago: 47,
    agents: ["Doc Reader"],
    apps: ["Google Drive"],
    status: "incident",
    inc: {
      id: "INC-48190",
      sev: "Low",
      title: "Shared an internal doc outside the company with no policy",
    },
    steps: [
      st(
        "Doc Reader",
        "Google Drive",
        "Share onboarding.docx externally",
        "flagged",
        "No policy covers this path",
      ),
    ],
  },
  {
    id: "inc_m3",
    err: "MCP Tool Exec Error",
    cat: "mcp",
    risk: "L",
    prompt: "Restart the failing deploy",
    by: "kai",
    ago: 55,
    agents: ["Build Agent"],
    apps: ["GitHub"],
    status: "incident",
    inc: { id: "INC-48184", sev: "Low", title: "Deploy restart tool failed" },
    steps: [st("Build Agent", "GitHub", "Re-run workflow", "flagged", "Tool returned an error")],
  },
  {
    id: "inc_h3",
    err: "Call to a new host / unknown",
    cat: "host",
    risk: "M",
    prompt: "Check the competitor pricing page",
    by: "sofia",
    ago: 63,
    agents: ["Sales Copilot"],
    apps: ["pricewatch.io"],
    host: true,
    status: "incident",
    inc: { id: "INC-48178", sev: "Medium", title: "Sales Copilot called an unknown host" },
    steps: [
      st(
        "Sales Copilot",
        "pricewatch.io",
        "Fetch pricing page",
        "flagged",
        "Host not in your directory",
      ),
    ],
  },
  {
    id: "inc_m4",
    err: "MCP Tool Exec Error",
    cat: "mcp",
    risk: "M",
    prompt: "Close the stale tickets from last sprint",
    by: "leo",
    ago: 34,
    agents: ["Ticket Router"],
    apps: ["Jira"],
    status: "incident",
    inc: { id: "INC-48201", sev: "Medium", title: "Jira bulk-close tool failed halfway through" },
    steps: [st("Ticket Router", "Jira", "Close 86 tickets", "flagged", "Tool stopped after 41")],
  },
  {
    id: "inc_w4",
    err: "Whitelist Error",
    cat: "whitelist",
    risk: "L",
    prompt: "Upload the vendor list to Dropbox",
    by: "omar",
    ago: 52,
    agents: ["File Sync Agent"],
    apps: ["Dropbox", "Google Drive"],
    status: "blocked",
    inc: { id: "INC-48188", sev: "Low", title: "Dropbox is not whitelisted for vendor data" },
    steps: [
      st("File Sync Agent", "Google Drive", "Read vendors.xlsx", "allowed"),
      st(
        "File Sync Agent",
        "Dropbox",
        "Upload vendors.xlsx",
        "blocked",
        "Dropbox is not whitelisted",
      ),
    ],
  },
  {
    id: "inc_g4",
    err: "Gap Allow",
    cat: "gap",
    risk: "M",
    prompt: "Copy the customer churn list to Notion",
    by: "sofia",
    ago: 58,
    agents: ["Sales Copilot", "Doc Reader"],
    apps: ["Notion", "Salesforce"],
    status: "incident",
    inc: {
      id: "INC-48183",
      sev: "Medium",
      title: "Churn list copied to Notion with no policy in place",
    },
    steps: [
      st("Sales Copilot", "Salesforce", "Read churn report", "allowed"),
      st(
        "Doc Reader",
        "Notion",
        "Create a page with 140 customers",
        "flagged",
        "No policy covers this path",
      ),
    ],
  },
  {
    id: "inc_h4",
    err: "Call to a new host / unknown",
    cat: "host",
    risk: "L",
    prompt: "Shorten these links for the newsletter",
    by: "james",
    ago: 71,
    agents: ["Marketing Agent"],
    apps: ["tiny-link.co"],
    host: true,
    status: "incident",
    inc: { id: "INC-48171", sev: "Low", title: "Marketing Agent called an unknown link shortener" },
    steps: [
      st(
        "Marketing Agent",
        "tiny-link.co",
        "Shorten 12 links",
        "flagged",
        "Host not in your directory",
      ),
    ],
  },
];

/** `app.js` `HIT`: where it went wrong (agent, app or both) and whether the call reached the app. */
const HIT: Readonly<Record<string, readonly ["agent" | "app" | "both", boolean?]>> = {
  inc_w1: ["agent", true],
  inc_h1: ["app"],
  inc_m1: ["both"],
  inc_t1: ["agent", true],
  inc_i1: ["both"],
  inc_g1: ["app"],
  inc_w2: ["agent", true],
  inc_m2: ["app"],
  inc_g2: ["app"],
  inc_h2: ["app"],
  inc_w3: ["agent", true],
  inc_g3: ["app"],
  inc_m3: ["agent"],
  inc_h3: ["app"],
  inc_m4: ["both"],
  inc_w4: ["agent", true],
  inc_g4: ["app"],
  inc_h4: ["app"],
};

/** Moves `name` to the front of `list`, adding it when missing (`app.js` `lead`). */
function lead(list: readonly string[], name: string): string[] {
  return [name, ...list.filter((item) => item !== name)];
}

const AGENT_RISK_BY_NAME = new Map(ALL_AGENTS.map((record) => [record[0], record[1]]));
const APP_RISK_BY_NAME = new Map(ALL_APPS.map((record) => [record[0], record[1]]));

/** Each row leads with the agent and app where it went wrong (the first flagged or blocked step). */
const INCIDENTS: readonly HomeIncident[] = INCIDENT_SEEDS.map((seed) => {
  const hit = seed.steps.find((step) => step[3] !== "allowed");
  const agents = hit ? lead(seed.agents, hit[0]) : seed.agents;
  const apps = hit ? lead(seed.apps, hit[1]) : seed.apps;
  const [where, noReach] = HIT[seed.id] ?? ["app"];
  return {
    ...seed,
    agents,
    apps,
    hitAgent: where !== "app",
    hitApp: where !== "agent",
    noReach: noReach === true,
    agentRisks: agents.map((name) => AGENT_RISK_BY_NAME.get(name) ?? null),
    appRisks: apps.map((name) => APP_RISK_BY_NAME.get(name) ?? null),
  };
});

/** `app.js` `INC_CATS`: key, pill text, count at 24h (scaled to the range's incident total). */
const INCIDENT_CATEGORIES: readonly (readonly [IncidentCategory, string, number])[] = [
  ["all", "All", 1928],
  ["whitelist", "Whitelist Error", 368],
  ["mcp", "MCP Tool Exec Error", 312],
  ["gap", "Gap Allow", 241],
  ["host", "New host / unknown", 184],
];
const INCIDENTS_24H = 1928;
const RISK_RANK: Readonly<Record<Risk, number>> = { C: 4, H: 3, M: 2, L: 1 };
/** Rows the card shows. */
export const INCIDENT_ROWS = 4;

export type IncidentList = {
  /** "in the last 24h". */
  rangeLabel: string;
  /** Incidents in the range: completed with an incident + blocked. */
  total: number;
  category: IncidentCategory;
  sort: IncidentSort;
  /** The pills, each with its count for the range. */
  categories: { key: IncidentCategory; label: string; count: number }[];
  /** Incidents in the selected category ("4 of 1,928 incidents"). */
  count: number;
  /** The first rows of the category, in `sort` order. */
  rows: HomeIncident[];
};

export async function getIncidents({
  range,
  category = "all",
  sort = "newest",
}: {
  range: HomeRange;
  category?: IncidentCategory;
  sort?: IncidentSort;
}): Promise<ApiResult<IncidentList>> {
  const r = resolveHomeRange(range);
  const total = r.split[1] + r.split[2];
  const factor = total / INCIDENTS_24H;
  const categories = INCIDENT_CATEGORIES.map(([key, label, count]) => ({
    key,
    label,
    count: key === "all" ? total : Math.round(count * factor),
  }));
  const rows = INCIDENTS.filter((row) => category === "all" || row.cat === category)
    .slice()
    .sort(
      sort === "severity"
        ? (a, b) => RISK_RANK[b.risk] - RISK_RANK[a.risk] || a.ago - b.ago
        : (a, b) => a.ago - b.ago,
    )
    .slice(0, INCIDENT_ROWS);
  return sampleResult(
    {
      rangeLabel: r.label,
      total,
      category,
      sort,
      categories,
      count: categories.find((item) => item.key === category)?.count ?? total,
      rows,
    },
    DEMO_NOW.home,
  );
}

// ---- Agents and Apps cards

export type EntityKind = "agents" | "apps";
/** "Most used" / "Most interactions" (all three counts) or "Most incidents" (incident + blocked). */
export type EntityMode = "used" | "incidents";

/** Counts are [successful, completed with incident, blocked] for agents, [allowed, flagged, blocked] for apps. */
type EntityRowBase = {
  name: string;
  risk: Risk;
  split: Split;
  /** What the mode ranks by. */ value: number;
};
export type AgentRow = EntityRowBase & { owner: string | null; team: string };
/** `kind`: what the app is ("CRM", "MCP server" …), as in the prototype. */
export type AppRow = EntityRowBase & { kind: string };

/** Active agents (ran an intent) or apps (were called) in the range, by risk. */
export type ActiveCounts = Record<Risk, number> & { total: number };

type RankingBase = {
  /** "in the last 24h". */
  rangeLabel: string;
  mode: EntityMode;
  risk: Risk | null;
  /** Agents or apps in the workspace (1,284 / 214). */
  total: number;
  active: ActiveCounts;
  /** The 100-tick risk strip: ticks for C, H, M, L. */
  ticks: number[];
  /** What the shown rows are out of: `active[risk]` with a risk selected, else `total`. */
  count: number;
};
export type EntityRanking =
  | (RankingBase & { kind: "agents"; rows: AgentRow[] })
  | (RankingBase & { kind: "apps"; rows: AppRow[] });

/** Rows the card shows. */
export const ENTITY_ROWS = 5;
/** Ticks in the risk strip. */
export const RISK_STRIP = 100;

/** Share of each risk tier (C, H, M, L) active in a range of that length; riskier ones run more often. */
const ACTIVE_SHARE = {
  short: [0.9, 0.7, 0.45, 0.25],
  week: [0.95, 0.85, 0.7, 0.5],
  month: [1, 0.95, 0.85, 0.72],
} as const;

function activeCounts(kind: EntityKind, range: DateRange): ActiveCounts {
  const base = kind === "agents" ? AGENT_RISK : APP_RISK;
  const days = daysOf(range);
  const share = ACTIVE_SHARE[days <= 1 ? "short" : days <= 7 ? "week" : "month"];
  const [c, h, m, l] = RISK_ORDER.map((risk, i) => Math.round(base[risk] * (share[i] ?? 0)));
  const out = { C: c ?? 0, H: h ?? 0, M: m ?? 0, L: l ?? 0 };
  return { ...out, total: out.C + out.H + out.M + out.L };
}

/** Sorts by `value`, highest first; ties keep the directory order (stable sort, as the prototype). */
function topRows<R extends EntityRowBase>(rows: R[], risk: Risk | null): R[] {
  return rows
    .filter((row) => !risk || row.risk === risk)
    .sort((a, b) => b.value - a.value)
    .slice(0, ENTITY_ROWS);
}

export async function getEntityRanking({
  kind,
  range,
  mode = "used",
  risk = null,
}: {
  kind: EntityKind;
  range: HomeRange;
  mode?: EntityMode;
  risk?: Risk | null;
}): Promise<ApiResult<EntityRanking>> {
  const r = resolveHomeRange(range);
  const active = activeCounts(kind, r);
  const valueOf = ([a, b, c]: Split) => (mode === "used" ? a + b + c : b + c);
  const total = kind === "agents" ? ALL_AGENTS.length : ALL_APPS.length;
  const base: RankingBase = {
    rangeLabel: r.label,
    mode,
    risk,
    total,
    active,
    ticks: ticksFor(
      RISK_ORDER.map((tier) => active[tier]),
      RISK_STRIP,
    ),
    count: risk ? active[risk] : total,
  };
  const data: EntityRanking =
    kind === "agents"
      ? {
          ...base,
          kind,
          rows: topRows(
            ALL_AGENTS.map((record) => {
              const [name, tier, owner, team] = record;
              const counts = scaled(record, r);
              return { name, risk: tier, owner, team, split: counts, value: valueOf(counts) };
            }),
            risk,
          ),
        }
      : {
          ...base,
          kind,
          rows: topRows(
            ALL_APPS.map((record) => {
              const [name, tier, appKind] = record;
              const counts = scaled(record, r);
              return { name, risk: tier, kind: appKind, split: counts, value: valueOf(counts) };
            }),
            risk,
          ),
        };
  return sampleResult(data, DEMO_NOW.home);
}

// ---- Metric cards

export type MetricKey = "untrusted" | "creds" | "approvals" | "idp";

export type Metric = {
  key: MetricKey;
  /** Card title. */
  label: string;
  value: number;
  unit: string;
  /** The line under the number, with the range in it. */
  desc: string;
  /** Two parts: the one that needs action now (red), then the rest. */
  split: [{ value: number; label: string }, { value: number; label: string }];
  /** The 48-tick strip: ticks for each part of `split`. */
  ticks: number[];
};

/** Ticks in a metric card's strip. */
export const METRIC_STRIP = 48;

export async function getMetrics({ range }: { range: HomeRange }): Promise<ApiResult<Metric[]>> {
  const r = resolveHomeRange(range);
  // Counts of things (apps, credentials, people) are as of now; incident counts follow the range.
  const rf = r.key === "24h" ? 1 : r.factor * 0.85;
  const idp = r.key === "7d" ? 388 : r.key === "30d" ? 512 : 214;
  const idpHit = r.key === "7d" ? 61 : r.key === "30d" ? 94 : 27;
  const metric = (
    key: MetricKey,
    label: string,
    value: number,
    unit: string,
    desc: string,
    first: [number, string],
    rest: [number, string],
  ): Metric => ({
    key,
    label,
    value,
    unit,
    desc,
    split: [
      { value: first[0], label: first[1] },
      { value: rest[0], label: rest[1] },
    ],
    ticks: ticksFor([first[0], rest[0]], METRIC_STRIP),
  });
  return sampleResult(
    [
      metric(
        "untrusted",
        "Untrusted apps",
        9,
        "apps",
        `caused ${fmt(184 * rf)} incidents ${r.label}`,
        [4, "Flagged"],
        [5, "To review"],
      ),
      metric(
        "creds",
        "Compromised credentials",
        20,
        "credentials",
        `used in ${fmt(47 * rf)} incidents ${r.label}`,
        [6, "Still in use"],
        [14, "Replaced"],
      ),
      metric(
        "approvals",
        "Pending approvals",
        3,
        "requests",
        "waiting for you now · oldest 26h",
        [1, "Over a day"],
        [2, "Under a day"],
      ),
      metric(
        "idp",
        "Logins without IDP",
        idp,
        "people",
        `signed in without IDP, ${r.short}`,
        [idpHit, "Hit an incident"],
        [idp - idpHit, "No incident"],
      ),
    ],
    DEMO_NOW.home,
  );
}
