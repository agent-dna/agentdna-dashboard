# AgentDNA frontend: architecture of the prototype port

> **Outdated in part.** Written for the first design. The pages now follow the newer one, which adds Incidents,
> Tools, Observability, Apps, Approvals and Users. The README describes the app as it is.

The HTML prototype in `public/prototype/` is rebuilt as Next.js 16 pages, screen by screen. Each page
outputs the prototype's markup and class names, so the prototype's own CSS styles it. Data comes from the
dashboard API where an endpoint exists, otherwise from typed sample data with the same function shape.

This file holds the decisions. `docs/port-plan.md` holds the ordered tasks. Each decision has a one-line
reason. Questions the prototype doesn't answer are at the end; the plan builds a default for each one
and names it, so nobody is blocked.

Sources read: `AGENTS.md`, `README.md`, `next.config.ts`, the prototype (`app.js`, `intents.js`,
`intents-data.js`, `agents.js`, `ask.js`, `data.js`, all `*.css`), `public/live-*.js`, everything in `src/`,
and the Next.js 16 docs in `node_modules/next/dist/docs/` (routing, layouts, CSS, Cache Components,
`use cache`, typed routes, `PageProps`/`LayoutProps`, Proxy, intercepting routes, instant navigation).

---

## 1. Route map

| Prototype screen (source)                                                                                           | App Router path       | File                                                                                            |
| ------------------------------------------------------------------------------------------------------------------- | --------------------- | ----------------------------------------------------------------------------------------------- |
| Home dashboard (`app.js` `renderShell`, `renderHeader`, `renderIntentsLeft/Right`, `renderEntity`, `renderMetrics`) | `/`                   | `src/app/(app)/(home)/page.tsx`                                                                 |
| Intents list (`intents.js` `showList`, `showClassic`)                                                               | `/intents`            | `src/app/(app)/intents/page.tsx` (exists)                                                       |
| Page of one intent (`intents.js` `showIntent`, hash `#intents/<id>`)                                                | `/intents/[intentId]` | `src/app/(app)/intents/[intentId]/page.tsx`                                                     |
| Agents list, table and cards views (`agents.js` `showList`, hash `#agents`)                                         | `/agents`             | `src/app/(app)/agents/page.tsx`                                                                 |
| Agent detail (`agents.js` `showAgent`, hash `#agents/<name>`)                                                       | `/agents/[agentId]`   | `src/app/(app)/agents/[agentId]/page.tsx`                                                       |
| Ask ADNA (`ask.js`)                                                                                                 | `/ask`                | `src/app/(app)/ask/page.tsx`                                                                    |
| Sign in (not in the prototype)                                                                                      | `/login`              | exists, unchanged                                                                               |
| Apps, Observability, Resources, Approvals, Users                                                                    | **no route**          | Not designed: the prototype only shows a toast ("… isn’t part of this Home prototype"). See Q1. |

Not routes (client overlays, opened from any page):

| Overlay (source)                                                                   | Opened from                                            | Why not a route                                                             |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------- |
| Command palette (`app.js` `openPalette`/`renderPalette`)                           | ⌘K, `/`, sidebar Search                                | A launcher over the current page, never a destination.                      |
| Inbox menu (`app.js` `inboxPop`)                                                   | Sidebar Inbox                                          | A popover anchored to the sidebar button.                                   |
| Intent drawer (`app.js` `intentDrawerHTML`)                                        | Palette, inbox, Ask answers, entity drawer, sheet rows | Opened over any page; the full page for an intent is `/intents/[intentId]`. |
| Agent / app drawer (`app.js` `entityDrawerHTML`)                                   | Palette, inbox, Ask answers, sheet rows                | Same; apps have no page yet (Q1).                                           |
| “View all” sheet (`app.js` `renderSheet`)                                          | Saved view “Finance apps”, (Home links, off: Q2)       | Same; transient list with its own search and paging.                        |
| Agents intent drawer, policy drawer (`agents.js` `openIntentDrawer`, `openPolicy`) | `/agents`, `/agents/[agentId]`                         | Local to the Agents screens; prototype keeps them out of the URL.           |
| Confirm dialog, toasts, popovers, tooltips, right-click “Ask about …” menu         | Everywhere                                             | Primitives.                                                                 |

Drawers are not intercepting/parallel routes (`@modal/(.)…`): the prototype opens them from places that
have no URL of their own (palette, inbox, Ask answers) and keeps no URL for them; intercepting routes
would add a slot and a `default.tsx` per segment for no visible gain. Revisit if someone asks for
shareable drawer links.

Sidebar destinations:

| Sidebar item                                               | Does                                                                            |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Search ⌘K                                                  | opens the palette                                                               |
| Ask ADNA                                                   | goes to `/ask`; if already there, starts a new chat (`ASK.newChat`)             |
| Inbox (count)                                              | opens the inbox menu                                                            |
| Home                                                       | `/`                                                                             |
| Intents                                                    | `/intents`                                                                      |
| Agents                                                     | `/agents`                                                                       |
| Apps, Observability, Resources, Approvals (count 3), Users | toast “X isn’t part of this Home prototype” (Q1)                                |
| Saved view “Blocked intents”                               | `/intents?tab=blocked` (Q3)                                                     |
| Saved view “Agents with incidents”                         | `/?agents=incidents` (Home, Agents card in “Most incidents” mode, card flashes) |
| Saved view “Finance apps”                                  | opens the apps sheet filtered to SAP ERP · finance, Stripe, Workday, Gmail      |
| Workspace switcher, account menu                           | popovers (`app.js` `case 'workspace'`, `case 'account'`)                        |

URLs: build them with template literals (`` `/intents/${id}` ``), which typed routes check. Put every
builder in `src/lib/routes.ts` (`intentHref(id)`, `agentHref(id, query)`, `homeHref({ range })` …); that
file is the only place allowed to use `as Route`, for query strings. Reason: typed routes reject
non-literal strings, and one file keeps the casts in sight.

## 2. Layouts

```
src/app/layout.tsx                 root: <html>, fonts, every stylesheet (§3), metadata
src/app/(app)/layout.tsx           signed-in frame: AppShell (sidebar) + client providers + overlay host
src/app/(app)/(home)/page.tsx      /
src/app/(app)/intents/…            /intents, /intents/[intentId]
src/app/(app)/agents/…             /agents, /agents/[agentId]
src/app/(app)/ask/page.tsx         /ask
src/app/login/…                    outside (app): no sidebar
```

`(app)/layout.tsx` holds what every signed-in page shares, because the prototype keeps it alive across
screens:

- `AppShell`: `<div className="app" id="app">` + `Sidebar`. It no longer renders `<main>`.
- `WorkspaceProviders` (one client component) wrapping, in this order:
  `OverlayProvider` (toasts, confirm dialog, popover/tooltip roots, drawer and sheet host, palette),
  `DemoActionsProvider` (§6), `AskProvider` (§6).
- Global keyboard handler (`ShortcutsHandler`): ⌘K / Ctrl K and `/` open the palette, Esc closes the
  topmost overlay in the prototype's order (dialog → popover → palette → drawer → sheet).
- The overlays render into `document.body` through portals, like the prototype appends them to `<body>`
  (their CSS is `position: fixed` with fixed z-indexes: sheet 75, drawer 85, palette 89, dialog 94).

Each page renders its own `<main>` through `<Main variant>`:
`<main className="main">` (Home), `"main in-main"` (Intents), `"main ag-main"` (Agents), `"main ask-main"`
(Ask). Reason: the prototype scopes each screen's CSS to its `<main>` class, so the page must own it.

Each page then starts with its header (`TopBar`, `.header`, with the screen's extra class: `in-h`,
`ag-dh`, `ask-head`) and puts its body below. Home's body is `<div className="content">`; Intents' is
`<div className="ix">` (`PageContent`).

Home's cards are not clickable (the prototype sets `body.no-next` and ignores `inspect`, `entity` and
`viewall-*` clicks inside `.content`). Put `no-next` on the `#app` div: the CSS selector is
`.no-next .content …`, so any ancestor works and `<body>` stays in the root layout. See Q2.

## 3. Styling

Rule (unchanged): copy the prototype's stylesheets into `src/styles/prototype/` **byte for byte** and output
the prototype's markup and class names. Never edit or reformat those files. Tailwind is layout glue only,
never a replacement for a prototype class.

All stylesheets are imported once, in `src/app/layout.tsx`, in this order:

```ts
import "./globals.css"; // Tailwind (its base layer loses to unlayered CSS below)
import "@/styles/prototype/styles.css"; // tokens, shell, cards, overlays: every screen
import "@/styles/prototype/home-lite.css"; // Home, loaded after styles.css in the prototype
import "@/styles/prototype/ask.css"; // .ask-main …
import "@/styles/prototype/agents.css"; // .ag-main …
import "@/styles/prototype/intents.css"; // .in-main, .ix-*, .nx-*
import "@/styles/fonts.css"; // ours: maps the prototype's font names to next/font
```

Reasons: the order is the prototype's `index.html` order, and its cascade depends on it; the Next docs say
global CSS imported in a route is not removed on navigation and order follows import order, so importing
per page would make the cascade depend on which page was visited first. Every screen's rules are already
scoped by its `<main>` class.

- `src/styles/shell.css` is deleted: it was a stand-in for `styles.css`.
- `src/styles/fonts.css` (ours, tiny): `:root { --font: var(--font-inter), …; --mono: var(--font-geist-mono), … }`
  and `.in-main { --mono2: var(--font-roboto-mono), … }`. Reason: the prototype names Inter, Geist Mono
  and Roboto Mono by family name; next/font serves them under generated names, and we may not edit the
  prototype CSS.
- Fonts: `next/font/google` Inter (replaces Geist sans), Geist Mono, Roboto Mono, as CSS variables on `<html>`.
- Assets: copy `public/prototype/assets/` to `public/assets/` unchanged. Components use `/assets/intents/<name>.svg`
  (`AssetIcon`) and `/assets/logos/<name>` (`AppLogo`). Reason: lets the `/assets/*` rewrite go, and the
  prototype copy keeps working at `/prototype/index.html`.
- Inline `style` attributes the prototype sets (`--r:${i}`, `grid-column: span N`, colours from data) are
  kept as React `style` props.
- Animations the prototype does with `element.animate` (card flash, gauge easing) are ported as small hooks
  (`useFlash`, `useAnimatedNumber`), not CSS changes.

## 4. Server and Client Components

- Pages and layouts are Server Components. They read `params`/`searchParams` (typed with the global
  `PageProps<'/route'>` / `LayoutProps<'/route'>`), call the data function, and pass plain props down.
- `"use client"` goes on the **smallest component that has state, effects or handlers**: a card with
  toggles, the gauge, a popover button, the palette. Never on a page or a whole card list.
- Client components get URL state from props, not `useSearchParams`, where the page already has it.
  When they must read it themselves, they sit inside `<Suspense>` (prerendering suspends on it).
- Request-time work (`searchParams`, `cookies()`, API calls) sits inside `<Suspense>` with a fallback shaped
  like the loaded UI (see the existing `IntentsLoading`). Don't `await` request data at the top of a layout:
  it would hold every page behind it. Don't set `export const instant = false`.
- Client components never import `src/lib/api/*` (server-only) or call sample getters directly. When an
  overlay needs data after the page has rendered (drawers, sheet, palette search, Ask), it calls a Server
  Function in `src/app/(app)/_actions/<thing>.ts` (`"use server"`), which validates its input with Zod and
  calls the same `get*` function a page would. Reason: when an endpoint arrives, only the `get*` function
  changes, not the component.
- Behaviour from the prototype's `data-act`/`data-in`/`data-ag`/`data-a` handlers becomes React handlers on
  the element; nothing queries the DOM by selector.

## 5. Data

One shape for everything: `Promise<ApiResult<T>>` (`{ ok: true, data, receivedAt } | { ok: false, error }`).
`ApiResult` and `ApiError` move from `src/lib/api/client.ts` to `src/lib/api/types.ts` (no `server-only`), so
sample code and client components can import the type. `receivedAt` is the "now" for relative times; sample
data uses the prototype's demo clock (Home `2026-11-26 10:02`, Intents and Agents `2026-12-10 09:42`), so
"6m ago" renders the same on server and client.

Sample data lives in `src/lib/sample/`, ported from the prototype as typed, deterministic TypeScript (the
prototype's seeded `rng` included, so the numbers match). Every exported getter has the signature the API
function will have, returns `ApiResult`, and has unit tests that pin a few numbers from the prototype.
Swapping in the API later means re-exporting from `src/lib/api/<x>.ts` instead.

| Screen / part                                  | Function                                                                                                                          | Source today                                                     |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Shared sample base                             | `src/lib/sample/core.ts`: people, team, intents, agents, apps, ranges, `customRange`, `scaled`, `largestRemainder`, `synthIntent` | port of `data.js`                                                |
| Home: date range, Intents gauge, critical line | `getIntentSummary({ range })` → `src/lib/sample/home.ts`                                                                          | `data.js` `RANGES`, `app.js` `renderIntentsLeft`                 |
| Home: Incidents list                           | `getIncidents({ range, category, sort })`                                                                                         | `app.js` `INCIDENTS`, `INC_CATS`, `HIT`                          |
| Home: Agents and Apps cards                    | `getEntityRanking({ kind, range, mode, risk })`                                                                                   | `app.js` `entities`, `activeCounts`, `ranked`                    |
| Home: 4 metric cards                           | `getMetrics({ range })`                                                                                                           | `app.js` `METRICS`                                               |
| Palette                                        | `searchWorkspace({ q })` → `src/lib/sample/workspace.ts`                                                                          | `app.js` `renderPalette`                                         |
| Inbox                                          | `getInbox()`                                                                                                                      | `app.js` `INBOX`                                                 |
| Assign menu                                    | `getTeam()`                                                                                                                       | `data.js` `TEAM`                                                 |
| Intent drawer                                  | `getIntentDetail({ id })`                                                                                                         | `data.js` `INTENTS` + `INCIDENTS` + `synthIntent`                |
| Agent/app drawer                               | `getEntityDetail({ kind, name, range })`                                                                                          | `app.js` `entityDrawerHTML`                                      |
| View-all sheet                                 | `getIntentSheetPage({ tab, q, filters, page })`, `getEntitySheetPage({ kind, risk, only, q, page, range })`                       | `app.js` `renderSheet`                                           |
| Intents list                                   | `getAllIntents()` (new, in `src/lib/api/intents.ts`)                                                                              | **API** `/intent-list`, every page (see below)                   |
| Page of one intent                             | `getIntentInfo(id)` + `toIntentPage()` (exist)                                                                                    | **API** `/intent-info`                                           |
| Agents list + fleet overview                   | `getAgents({ range })`, `getFleetOverview({ range })` → `src/lib/sample/agents.ts`                                                | `agents.js` `M`, `POLICY`, `rows`, `overviewHTML`, `fleetSeries` |
| Agent detail                                   | `getAgent({ id, range })` (credentials, intents, series, policy versions)                                                         | `agents.js` `credsOf`, `intentsOf`, `series`, `policyOf`         |
| Ask ADNA                                       | `askAdna({ question, attachment, memory })` → `src/lib/sample/ask/`                                                               | `ask.js` `route`, `detect`, `A_*`, `ENT`                         |

Intents list loads every page. The prototype at `/` already does this (`public/live-data.js` fetches up to
100 pages, 4 at a time) because the list searches, filters, sorts, groups and filters by date in the
browser, and the API only takes `page` and `filter=all|threats|safe`. `getAllIntents()` does the same on the
server (same cap and parallelism, dedupe by `intentID`), so every prototype control works, including the
Warning tab, and the existing "waiting for the API" disabled states go away. Reason: same behaviour as what
users have at `/` today. When the API can search and sort, this becomes paged again (Q6).

Agents get stable ids. The prototype keys agents by name, and its generated tail has duplicate names.
`src/lib/sample/agents.ts` gives each agent an `id` (slug of the name, `-2`, `-3` … on repeats), and every
place that showed a name keeps showing it.

Mutations (assign, resolve, revoke access, pause, restrict, set owner, mark reviewed, revoke credential)
have no API. They stay in-memory demo state (§6), like the prototype, with the same toasts and Undo. Q14.

## 6. State that crosses screens

| State                                                                                                                                  | Where                                                                                     | Why                                                                                                                                                                                                                        |
| -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Home date range                                                                                                                        | URL: `/?range=24h\|7d\|30d`, or `?from=YYYY-MM-DD&to=YYYY-MM-DD` for custom               | Server renders the numbers for it; shareable; the palette's "Show the last 7 days" is a link.                                                                                                                              |
| Intents list date range and tab                                                                                                        | URL: `/intents?range=24h\|7d\|30d\|all&tab=all\|blocked\|warning\|successful`             | Saved view "Blocked intents" is a link; back button works. Replaces today's `?filter=`.                                                                                                                                    |
| Intents list search, filters, sorts, group                                                                                             | Component state                                                                           | Prototype keeps them in memory and resets on reload; too rich for a URL.                                                                                                                                                   |
| Intents list view (layout, columns, order, density)                                                                                    | `localStorage` `adna.intents.view` (exists, `use-table-view.ts`)                          | Same key as the prototype; per browser.                                                                                                                                                                                    |
| Agents list range, search, sort, team, filters, view                                                                                   | URL: `/agents?range&q&sort&team&inc&noowner&view`                                         | The detail page's Previous/Next and "n / N" walk the _filtered_ list, so `/agents/[agentId]` must get the same query.                                                                                                      |
| Selected intent / agent                                                                                                                | Route param                                                                               | It's a page.                                                                                                                                                                                                               |
| Selected hop, play state, zoom                                                                                                         | Component state                                                                           | Prototype keeps it out of the URL.                                                                                                                                                                                         |
| Home: incidents category/sort, Agents/Apps card mode and risk                                                                          | Component state, initial value from URL where a saved view needs it (`?agents=incidents`) | Prototype keeps it in memory.                                                                                                                                                                                              |
| Home view (Standard / Status focus)                                                                                                    | `localStorage` `agentdna.homeView` + `data-view` on `<html>`, set by the account menu     | Prototype does exactly this (Q4).                                                                                                                                                                                          |
| Demo actions: assignments, resolved, critical incident (assignee/revoked/resolved), paused agents, restricted apps, owners, inbox read | `DemoActionsProvider` (client context in `(app)/layout`), in memory                       | Read and changed from Home cards, drawers, sheet, palette and inbox on any page; resets on reload like the prototype. Replaced by Server Actions when endpoints exist. One store for pause state on Home and Agents (Q11). |
| Ask conversation, report panel, pending "ask about" context                                                                            | `AskProvider` (client context in `(app)/layout`)                                          | The prototype keeps the thread when you leave Ask and come back; right-click "Ask about …" on Home hands a context object (too big for a URL) to `/ask`. A plain question may also come as `/ask?q=…`.                     |
| Overlays open (palette, drawer, sheet, dialog, popover, tooltip)                                                                       | `OverlayProvider`                                                                         | One host enforces the prototype's stacking and Esc order.                                                                                                                                                                  |

## 7. Shared components

Folders are named after the stylesheet family their markup belongs to:

- `src/components/ix/`: the Intents list widgets that exist today in `src/components/ui/`, moved as they are
  (they output `intents.css` classes: `ix-btn`, `ix-card`, `ix-tbl`, `nx-chip`, `in-pop ix-pop` …). Use only on
  Intents screens.
- `src/components/ui/`: primitives that output `styles.css` classes (`.btn`, `.seg`, `.pop`, `.mi`, `.pill` …).
- `src/components/overlays/`: the overlay host and its hooks.
- `src/components/workspace/`: app-wide widgets built on the above (drawers, sheet, palette, inbox, assign).
- `src/components/layout/`: shell (exists).
- Screen-only components live in their route folder under `_components/`.

| Component                                                                                                                                               | Props (main)                                                                                                                                                                                                      | Used by                                                                           | Status                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `layout/AppShell`                                                                                                                                       | `workspace, sections, user, children`                                                                                                                                                                             | `(app)/layout`                                                                    | exists; change to `.app`, drop `<main>`, add account                                                                                       |
| `layout/Sidebar`, `SidebarLink`                                                                                                                         | `sections` (items: `href` **or** `action: "palette"\|"ask"\|"inbox"\|"finance-apps"\|"toast"`), `count`, `dot`, `shortcut`                                                                                        | `(app)/layout`                                                                    | exists; extend                                                                                                                             |
| `layout/Main`                                                                                                                                           | `variant?: "in"\|"ag"\|"ask"`, `className`                                                                                                                                                                        | every page                                                                        | new                                                                                                                                        |
| `layout/TopBar`                                                                                                                                         | `title, className?, children`                                                                                                                                                                                     | every page                                                                        | exists; add `className`                                                                                                                    |
| `layout/PageContent`                                                                                                                                    | `children`                                                                                                                                                                                                        | Intents                                                                           | exists (`.ix`)                                                                                                                             |
| `ui/Icon`                                                                                                                                               | `name`, `family?: "i"\|"ix-i"` (default `"i"`), `className`                                                                                                                                                       | all                                                                               | exists; add `family` and every prototype inline icon (`app.js ICONS`, `intents.js IP`, `agents.js P`, `ask.js I`) under its prototype name |
| `ui/AssetIcon`                                                                                                                                          | `name, size, className` → `<img class="ii" src="/assets/intents/…">`                                                                                                                                              | intent page                                                                       | new                                                                                                                                        |
| `ui/AppLogo`                                                                                                                                            | `name, size` → logo `<img>` or letter tile (`intents.js logo`)                                                                                                                                                    | Intents, intent page                                                              | new                                                                                                                                        |
| `ui/Button`                                                                                                                                             | `variant?: "primary"\|"danger"\|"destructive"\|"ghost"`, `icon?`, `on?`, `size?: "sm"` → `.btn`                                                                                                                   | Home, drawers, sheet, Agents, Ask                                                 | new                                                                                                                                        |
| `ui/Segmented`                                                                                                                                          | `label, options, value, onChange` → `.seg` with `aria-pressed`                                                                                                                                                    | Home range, Agents range/view                                                     | new                                                                                                                                        |
| `ui/Pill`, `ui/Avatar`, `ui/EntityChip`                                                                                                                 | small                                                                                                                                                                                                             | drawers, sheet                                                                    | new                                                                                                                                        |
| `overlays/OverlayProvider` + `useToast()` (`toast(msg, { undo })`), `useConfirm()` (`confirm({ title, body, action, destructive }) → Promise<boolean>`) | —                                                                                                                                                                                                                 | all                                                                               | new                                                                                                                                        |
| `overlays/Popover`                                                                                                                                      | `anchor` (element or `{x,y}`), `align`, `width`, `className`, `onClose`, `children` → `.pop`; with `MenuTitle` (`.ptitle`), `MenuItem` (`.mi`, `checked`, `tall`, `sub`), `MenuSearch` (`.search`), `MenuDivider` | assign, inbox, workspace, account, Home filters, custom range, sort, context menu | new                                                                                                                                        |
| `overlays/Tooltip`                                                                                                                                      | `useTooltip()` → `showAt(el, content)`, `showPoint(x, y, content)`, `hide()`; `<Tip text>` wrapper for `data-tt`                                                                                                  | Home, drawers                                                                     | new                                                                                                                                        |
| `overlays/Drawer`, `overlays/Sheet`, `overlays/Dialog`                                                                                                  | `label, onClose, children` → `.drawer`/`.sheet`/`.dialog` + `.scrim`                                                                                                                                              | workspace widgets                                                                 | new                                                                                                                                        |
| `workspace/AssignMenu`                                                                                                                                  | `anchor, current, onPick` (`assignPop`)                                                                                                                                                                           | Home incidents, intent drawer, entity drawer (owner)                              | new                                                                                                                                        |
| `workspace/IntentDrawer`, `workspace/EntityDrawer`                                                                                                      | `id` / `kind, name`                                                                                                                                                                                               | palette, inbox, sheet, Ask answers                                                | new                                                                                                                                        |
| `workspace/ViewAllSheet`                                                                                                                                | `kind, tab?, risk?, only?, title?`                                                                                                                                                                                | saved view, Home (off, Q2)                                                        | new                                                                                                                                        |
| `workspace/CommandPalette`                                                                                                                              | `initialItems`                                                                                                                                                                                                    | `(app)/layout`                                                                    | new                                                                                                                                        |
| `workspace/InboxMenu`                                                                                                                                   | `anchor`                                                                                                                                                                                                          | Sidebar                                                                           | new                                                                                                                                        |
| `workspace/RangeControl`                                                                                                                                | `value, custom?, onChange` (seg + Custom popover with presets and validation, `customPop`)                                                                                                                        | Home                                                                              | new                                                                                                                                        |
| `ix/*` (Button, Card, Chip, DataTable, Tabs, SearchInput, Badge, AppTile, Avatar, Popover, use-column-drag)                                             | as today                                                                                                                                                                                                          | Intents list                                                                      | moved, unchanged                                                                                                                           |

Hooks: `useFlash(ref)` (the prototype's `flash()`), `useAnimatedNumber`, `useShortcut(key, handler, { when })`
in `src/lib/hooks/`.

**Icon names (decided in T03).** Icons keep their prototype names. Where `agents.js` (`P`) or `ask.js` (`I`) draws a name differently from `app.js`, the name gets the file as a prefix: `agentsBot`, `agentsFilter`, `askList`. `filter`, `flag`, `down`, `up`, `grip` and `key` differ between the `.i` and `.ix-i` sets, so pass `family="ix-i"` for the Intents drawings. The full rule is at the top of `src/components/ui/icon.tsx`. `Button` also has a `dark` variant and an `iconEnd` prop (from `ask.js`).

## 8. `next.config.ts` end state

Today `/` is rewritten to the prototype, `/intents` redirects to `/#intents`, the prototype's files are
rewritten to the root, and signed-out visitors to `/` are redirected by config.

| Change                                                                                                                                                                                                                                | When (task)                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Drop `{ source: "/intents", destination: "/#intents" }`                                                                                                                                                                               | T01: the React Intents list must be reachable while it's built. `/` keeps the prototype's own Intents (via `#intents`). |
| Move "no session cookie → `/login`" from `redirects` to `src/proxy.ts` (all `(app)` routes; matcher excludes `_next`, `api`, `login`, `assets`, `prototype`, favicon, robots, sitemap)                                                | T05. Proxy runs before `beforeFiles` rewrites, so `/` stays protected.                                                  |
| `/` rewrite gets `missing: [{ type: "cookie", key: "adna_preview" }]`, so a browser with the cookie `adna_preview=1` sees the React Home while it's built (a cookie, not a query, so Home's own links like `/?range=7d` keep working) | T17                                                                                                                     |
| Remove the `/` rewrite and every `afterFiles` rewrite (`*.css`, `*.js`, `/assets/*`)                                                                                                                                                  | T44 (switch-over, after every screen is ported). `/prototype/index.html` keeps working with its own relative paths.     |
| Delete `public/live-data.js`, `public/live-intent.js`, `src/app/api/intents`, `src/app/api/intent-info`                                                                                                                               | T44: only the prototype at `/` used them.                                                                               |

End state: `redirects()` and `rewrites()` are gone; `headers()` (security headers) and the rest stay.
`public/prototype/` stays as the visual reference until the port is signed off (Q18).

## 9. Testing

Every task finishes with `pnpm lint && pnpm typecheck && pnpm test`. Per page:

- **Unit tests (Vitest)** for everything in `src/lib`: each sample getter pins a few numbers from the
  prototype (e.g. 24h split `[2892, 1157, 771]`, 1,284 agents, 214 apps); pure helpers (filters, sorts,
  `when` tests, answer routing, URL builders, range parsing).
- **Component tests (Testing Library)** for interactive parts: anything with a keyboard path (palette
  ↑/↓/Enter/Esc, menus, J/K row focus, track slider, mention menu), anything that changes data (assign +
  Undo, confirm dialogs), and URL-driven controls (range control calls the router with the right href).
- **One Playwright smoke test per route** in `e2e/<route>.spec.ts`: sets a dummy `agentdna_session` cookie
  (enough for the proxy; sample pages need nothing else), opens the route, checks the `<h1>` and one
  landmark element by role. API-backed routes accept either the loaded state or their error state, since CI
  has no API. Plus one signed-out test: an `(app)` route redirects to `/login`.
- **Visual check** (manual, by the orchestrator): the route at 1440px next to `/prototype/index.html`.

## 10. New dependencies

None. Everything above uses what the repo has (Next, React, Zod, clsx, tailwind-merge, Vitest, Testing
Library, Playwright). Charts, the gauge and the intent graph are SVG strings in the prototype and become
SVG elements in JSX.

---

## Open questions

Each has the default the plan builds until someone answers.

1. **Apps, Observability, Resources, Approvals, Users** are in the sidebar but not designed: the prototype
   shows a toast. _Default:_ same toast, no routes. Need designs (Apps also gets "Open in Apps" from the app
   drawer).
2. **Drawers and “View all” sheets on Home are switched off** (`NO_NEXT = true` in `app.js`; rows, entity
   bars and "View all" links do nothing on Home cards, while the palette, inbox and "Finance apps" still
   open them). _Default:_ keep them off on Home cards; build the drawers and sheet for the other entry points.
   Turning them on later is one flag.
3. **Saved view “Blocked intents”** in the prototype goes to Home and sets a tab that the Home card no
   longer shows (it now shows incident categories). _Default:_ link to `/intents?tab=blocked`, as the React
   nav does today.
4. **Home view “Status focus”** (account menu) sets `data-view="focus"` on `<html>`, but no CSS uses it, so it
   changes nothing. _Default:_ port the menu and the attribute only. Is the focus style coming?
5. **Home, Agents, Ask and the drawers have no API.** Which endpoints are planned, and when? Could the Home
   Intents card use `/intent-list` counts? (The API has all/threats/safe; Home shows successful / completed
   with incident / blocked, so they don't map one-to-one.)
6. **Intents list loads every page** (up to 100 × page size) to search, filter and sort in the browser, as `/`
   does today. Will the API support search, sort, date ranges and a warning filter? Until then, what's a safe
   cap?
7. **Intent page controls with no live data** (`intents.js` marks them `LIVE DATA`): Mark reviewed ("Saving
   reviews isn’t connected yet"), Export ("Export isn’t connected yet"), Ask ADNA about this hop, Full view,
   and the "Policy checks the agent reported" block (sample hero intent only). _Default:_ the same toasts as
   the prototype shows on live data; policy checks not shown.
8. **The sample intent pages** (hero `QmTq…Wox` and generated ones) are not ported: `/intents/[intentId]` shows
   API data only. Agree?
9. **Sign out, Profile, Keyboard shortcuts, workspace switching** only toast in the prototype. Sign out could
   clear the session cookie now; is there an API logout endpoint? _Default:_ toasts.
10. **Live updates on Home** (numbers tick up every 6 s on 24h; "Pause/Resume live updates" in the palette)
    are simulated. _Default:_ port the simulation on sample data.
11. **Pause state** is kept separately on Home/drawers and on the Agents page in the prototype, so pausing on
    one doesn't show on the other. _Default:_ one shared store.
12. **Agent ids**: the prototype keys agents by name and has duplicates. _Default:_ sample slug ids; the API
    id later. What will the real id be (DID)?
13. **Hard-coded counts and people**: Approvals "3", Inbox items, "Hari Krishnan · Security analyst",
    "Good morning, Hari". _Default:_ sample values. Should the name come from the signed-in session?
14. **Mutations are demo state** that resets on reload (assign, resolve, revoke access, pause, restrict, set
    owner, review, revoke credential, Ask's assign/approve buttons). Need endpoints.
15. **Ask ADNA answers are canned** (`ask.js route`). Is there a chat backend planned, and does it stream?
16. **Small screens**: the prototype's shell has no narrow layout; today's `shell.css` collapses the sidebar
    to icons, and that goes away with it. _Default:_ follow the prototype.
17. **"Upload policy"** on Agents only toasts ("Upload isn’t part of this prototype"). _Default:_ toast.
18. **When can `public/prototype/` be deleted?** _Default:_ keep it until every screen is signed off.
