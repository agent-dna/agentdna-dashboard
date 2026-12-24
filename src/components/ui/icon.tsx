import type { ComponentProps, CSSProperties, ReactNode } from "react";

import { cn } from "@/lib/utils";

/*
 * The prototype's inline icons, under their prototype names and with the same paths. Each prototype file
 * has its own set:
 *
 * - `app.js` `ICONS` (Home, sidebar, drawers), `agents.js` `P` and `ask.js` `I` draw with the `.i` class.
 *   Where `agents.js` or `ask.js` uses a name `app.js` already has but draws it differently, the name gets
 *   the file as a prefix: `P.bot` → `agentsBot`, `P.filter` → `agentsFilter`, `I.list` → `askList`.
 * - `intents.js` `IP` draws with the `.ix-i` class (`family="ix-i"`). Its `filter`, `flag`, `down`, `up`,
 *   `grip` and `key` differ from the ones above, so the family picks which drawing a name gets.
 */

const appIcons = {
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ),
  inbox: (
    <>
      <path d="M22 12h-6l-2 3h-4l-2-3H2" />
      <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
    </>
  ),
  home: (
    <>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V20h14V9.5" />
    </>
  ),
  list: <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />,
  bot: (
    <>
      <rect x="4" y="8" width="16" height="12" rx="2" />
      <path d="M12 8V4M9 13v2M15 13v2" />
    </>
  ),
  activity: <path d="M22 12h-4l-3 9L9 3l-3 9H2" />,
  grid: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </>
  ),
  approve: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  users: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </>
  ),
  filter: <path d="M3 6h18M7 12h10M10 18h4" />,
  userPlus: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M19 8v6M22 11h-6" />
    </>
  ),
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  x: <path d="M18 6 6 18M6 6l12 12" />,
  updown: <path d="m7 15 5 5 5-5M7 9l5-5 5 5" />,
  db: (
    <>
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
      <path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  check: <path d="M20 6 9 17l-5-5" />,
  ban: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m5.7 5.7 12.6 12.6" />
    </>
  ),
  pause: (
    <>
      <rect x="6" y="5" width="4" height="14" rx="1" />
      <rect x="14" y="5" width="4" height="14" rx="1" />
    </>
  ),
  ext: (
    <>
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <path d="M15 3h6v6M10 14 21 3" />
    </>
  ),
  left: <path d="m15 18-6-6 6-6" />,
  right: <path d="m9 18 6-6-6-6" />,
  alert: (
    <>
      <path d="M12 9v4M12 17h.01" />
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
    </>
  ),
  app: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),
  agent: (
    <>
      <rect x="4" y="8" width="16" height="12" rx="3" />
      <path d="M12 8V5M9.5 13.5v1M14.5 13.5v1" />
    </>
  ),
  tool: (
    <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.1-3.1a5.5 5.5 0 0 1-7.3 7.3L6.9 20.1a2.1 2.1 0 0 1-3-3l6.6-6.6a5.5 5.5 0 0 1 7.3-7.3z" />
  ),
  flag: <path d="M4 22V4a1 1 0 0 1 1-1h12l-2 4 2 4H5" />,
  undo: (
    <>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h11a5 5 0 0 1 0 10h-3" />
    </>
  ),
  down: <path d="M12 5v14M6 13l6 6 6-6" />,
  chevD: <path d="m6 9 6 6 6-6" />,
  spark: (
    <path d="M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7z" />
  ),
} satisfies Record<string, ReactNode>;

const agentsIcons = {
  lines: <path d="M4 6h16M4 12h16M4 18h10" />,
  gate: (
    <>
      <path d="M3 12h12M11 8l4 4-4 4" />
      <path d="M20 4v16" />
    </>
  ),
  agentsBot: (
    <>
      <rect x="4" y="8" width="16" height="12" rx="3" />
      <path d="M12 8V5M9.5 13.5v1M14.5 13.5v1" />
    </>
  ),
  agentsFilter: <path d="M3 5h18l-7 8v6l-4 2v-8z" />,
  chevR: <path d="m9 18 6-6-6-6" />,
  chevL: <path d="m15 18-6-6 6-6" />,
  swap: <path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />,
  shieldx: (
    <>
      <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
      <path d="M9.5 9.5l5 5M14.5 9.5l-5 5" />
    </>
  ),
  policy: (
    <>
      <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  pen: (
    <>
      <path d="M4 20h4L19 9l-4-4L4 16z" />
      <path d="m13.5 6.5 4 4" />
    </>
  ),
  play: <path d="M7 5v14l11-7z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  key: (
    <>
      <circle cx="7.5" cy="15.5" r="4.5" />
      <path d="M10.7 12.3 21 2M16 7l3 3M14 9l2 2" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
    </>
  ),
  download: <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />,
  upload: <path d="M12 21V9M7 14l5-5 5 5M5 3h14" />,
} satisfies Record<string, ReactNode>;

const askIcons = {
  chat: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  arrowR: <path d="M5 12h14M13 6l6 6-6 6" />,
  chev: <path d="m9 18 6-6-6-6" />,
  grip: (
    <>
      <circle cx="9" cy="6" r="1" />
      <circle cx="15" cy="6" r="1" />
      <circle cx="9" cy="12" r="1" />
      <circle cx="15" cy="12" r="1" />
      <circle cx="9" cy="18" r="1" />
      <circle cx="15" cy="18" r="1" />
    </>
  ),
  askList: <path d="M4 6h16M4 12h16M4 18h16" />,
  bars: <path d="M6 20V11M12 20V5M18 20v-6" />,
  hbars: <path d="M4 6h9M4 12h16M4 18h6" />,
  table: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
      <path d="M3.5 9.5h17M9.5 9.5v10" />
    </>
  ),
  pie: (
    <>
      <path d="M3.5 17a8.5 8.5 0 0 1 17 0" />
      <path d="M8 17a4 4 0 0 1 8 0" />
    </>
  ),
  up: <path d="M12 19V5M6 11l6-6 6 6" />,
  doc: (
    <>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h6" />
    </>
  ),
  team: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  person: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1" />
    </>
  ),
} satisfies Record<string, ReactNode>;

const intentsIcons = {
  chevD: <path d="m6 9 6 6 6-6" />,
  list: <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 16v-4M12 8h.01" />
    </>
  ),
  pencil: (
    <>
      <path d="M4 20h4L19 9l-4-4L4 16z" />
      <path d="m13.5 6.5 4 4" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  sort: <path d="m8 9 4-4 4 4M8 15l4 4 4-4" />,
  up: <path d="m8 14 4-4 4 4" />,
  down: <path d="m8 10 4 4 4-4" />,
  download: <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />,
  key: (
    <>
      <rect x="2" y="6" width="20" height="12" rx="2" />
      <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" />
    </>
  ),
  x: <path d="M18 6 6 18M6 6l12 12" />,
  check: <path d="M20 6 9 17l-5-5" />,
  flag: <path d="M4 21V4M4 4h12l-2 4 2 4H4" />,
  cal: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3 9 5-9 5-9-5z" />
      <path d="m3 13 9 5 9-5" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
    </>
  ),
  bot: (
    <>
      <rect x="4" y="8" width="16" height="12" rx="3" />
      <path d="M12 8V5M9.5 13.5v1M14.5 13.5v1" />
    </>
  ),
  app: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),
  circle: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  percent: (
    <>
      <path d="M19 5 5 19" />
      <circle cx="7" cy="7" r="2.5" />
      <circle cx="17" cy="17" r="2.5" />
    </>
  ),
  hash: <path d="M5 9h14M5 15h14M10 4 8 20M16 4l-2 16" />,
  text: <path d="M4 7V5h16v2M12 5v14M9 19h6" />,
  gauge: (
    <>
      <path d="M4 16a8 8 0 1 1 16 0" />
      <path d="m12 16 4-5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />,
  plus: <path d="M12 5v14M5 12h14" />,
  arrowU: <path d="M12 19V5M6 11l6-6 6 6" />,
  chevL: <path d="m15 18-6-6 6-6" />,
  chevR: <path d="m9 18 6-6-6-6" />,
  arrowD: <path d="M12 5v14M6 13l6 6 6-6" />,
  filter: <path d="M4 6h16M7 12h10M10 18h4" />,
  grip: (
    <>
      <circle cx="9" cy="6" r="1.3" fill="currentColor" />
      <circle cx="15" cy="6" r="1.3" fill="currentColor" />
      <circle cx="9" cy="12" r="1.3" fill="currentColor" />
      <circle cx="15" cy="12" r="1.3" fill="currentColor" />
      <circle cx="9" cy="18" r="1.3" fill="currentColor" />
      <circle cx="15" cy="18" r="1.3" fill="currentColor" />
    </>
  ),
  shield: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />,
  arrowR: <path d="M5 12h14M13 6l6 6-6 6" />,
} satisfies Record<string, ReactNode>;

/** Names the React pages used before the prototype names. Same drawings, in every family. */
const aliases = {
  "arrow-down": appIcons.down,
  "arrow-right": appIcons.arrow,
  "arrow-up": intentsIcons.arrowU,
  "chevron-down": appIcons.chevD,
  "chevron-left": intentsIcons.chevL,
  "chevron-right": intentsIcons.chevR,
  "chevron-up": <path d="m6 15 6-6 6 6" />,
  "sort-down": intentsIcons.down,
  "sort-up": intentsIcons.up,
  // The sidebar's "Ask ADNA" icon (`index.html`, `app.js` `ASK_SVG`): drawn on a 16×16 grid, see `frames`.
  ask: (
    <>
      <path d="M2.6 4.2a1.6 1.6 0 0 1 1.6-1.6h7.6a1.6 1.6 0 0 1 1.6 1.6v5.2a1.6 1.6 0 0 1-1.6 1.6H7.4l-2.8 2.2V11h-.4a1.6 1.6 0 0 1-1.6-1.6z" />
      <path d="M5.6 5.6h4.8M5.6 8h2.8" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconFamily = "i" | "ix-i";

/** Each family's drawing for every name: its own set wins, the others fill in. */
const families = {
  i: { ...intentsIcons, ...askIcons, ...agentsIcons, ...appIcons, ...aliases },
  "ix-i": { ...askIcons, ...agentsIcons, ...appIcons, ...intentsIcons, ...aliases },
} satisfies Record<IconFamily, Record<string, ReactNode>>;

export type IconName = keyof (typeof families)["i"];

/** Icons not on the 24×24 grid. */
const frames: Partial<Record<IconName, { viewBox: string; style: CSSProperties }>> = {
  ask: { viewBox: "0 0 16 16", style: { strokeWidth: 1.25 } },
};

export type IconProps = Omit<ComponentProps<"svg">, "name" | "children"> & {
  name: IconName;
  /** The prototype's icon class: `"i"` (`styles.css`, every screen) or `"ix-i"` (Intents, `intents.css`). */
  family?: IconFamily;
};

/**
 * `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">`, as the prototype's `icon()`, `xi()` and `ic()`
 * output it. The stylesheet sets its size, stroke and colour. Decorative by default (hidden from screen
 * readers): give the parent the accessible name.
 */
export function Icon({ name, family = "i", className, style, ...props }: IconProps) {
  const frame = frames[name];
  return (
    <svg
      className={cn(family, className)}
      viewBox={frame?.viewBox ?? "0 0 24 24"}
      aria-hidden="true"
      style={frame || style ? { ...frame?.style, ...style } : undefined}
      {...props}
    >
      {families[family][name]}
    </svg>
  );
}
