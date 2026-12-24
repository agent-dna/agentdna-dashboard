# Port plan: AgentDNA prototype → Next.js

> **Outdated in part.** Written for the first design. The pages now follow the newer one, which adds Incidents,
> Tools, Observability, Apps, Approvals and Users. The README describes the app as it is.

Ordered tasks for the frontend-dev agent. Read `docs/architecture.md` first; section numbers (§) point there.
Prototype line numbers are approximate (`~L`). Every task ends with `pnpm lint && pnpm typecheck && pnpm test`
clean, and is checked at 1440px next to `/prototype/index.html`.

- **Status**: `todo | in-progress | done | blocked`. The orchestrator updates it.
- **Parallel: yes** means the task touches only its own route folder (or new files no other open task
  touches), so it can be built at the same time as tasks from **other tracks**. Tasks in the same track
  still follow their `Depends on`. **Parallel: no** tasks touch shared files (layout, shared components,
  config) and run alone.

Tracks: Foundations T01–T15 · Home T16–T22 · Intents list T23–T27 · Intent page T28–T30 · Agents T31–T36 ·
Ask ADNA T37–T43 · Switch-over T44.

---

## Foundations

## T01 · Styles, fonts and assets; pages own their `<main>`

Status: done — prototype CSS (5 files) + assets copied, fonts via next/font + fonts.css, shell.css removed, Main component, /intents redirect dropped. Differs: login card has no border (vars now scoped to .in-main); sidebar loses shell.css small-screen icon mode (T03/T04).
Depends on: —
Parallel: no
Route: all
Prototype source: `index.html` (stylesheet order, fonts); `styles.css` L1–L90 (tokens, `.app`, `.sidebar`, `.main`, `.header`)
Build:

- Copy `styles.css`, `home-lite.css`, `ask.css`, `agents.css` from `public/prototype/` to `src/styles/prototype/` unchanged.
- Copy `public/prototype/assets/` to `public/assets/` unchanged.
- `src/app/layout.tsx`: imports in the §3 order; fonts Inter, Geist Mono, Roboto Mono via `next/font/google` as CSS variables.
- New `src/styles/fonts.css` (§3). Delete `src/styles/shell.css`.
- `src/components/layout/app-shell.tsx`: `<div className="app" id="app">`, no `<main>`.
- New `src/components/layout/main.tsx` (`Main`, §7). `TopBar` gets `className`.
- `src/app/(app)/intents/page.tsx` and `_components/intents-view.tsx`: render `<Main variant="in">` around `TopBar` + `PageContent` (loading, error and loaded states).
- `next.config.ts`: remove the `/intents` → `/#intents` redirect only.

Reuse: `AppShell`, `TopBar`, `PageContent`
Data: —
Done when:

- `/intents` (signed in) looks as it did before the change, now under the prototype's `styles.css`: sidebar 232px, white rounded main panel, Inter.
- `/login` and the 404 page still render readably (they don't use prototype classes).
- `src/styles/prototype/*.css` are byte-identical to `public/prototype/*.css` (`cmp`).
- `/prototype/index.html` and `/` still show the prototype.

## T02 · Move the Intents widgets to `src/components/ix`

Status: done — 15 files moved ui/ → ix/ unchanged, imports updated, README. Note: /login and error.tsx import ix Card/Button; switch to ui/Button after T03 or with the real sign-in page.
Depends on: T01
Parallel: no
Route: /intents
Prototype source: — (mechanical)
Build: move `button, card, chip, tabs, search-input, badge, app-tile, avatar, popover, data-table, use-column-drag` (+ tests) from `src/components/ui/` to `src/components/ix/`; `icon.tsx` stays in `ui`. Update imports. README "Styles" and project-structure sections: say which folder is which family (§7).
Reuse: everything, unchanged
Data: —
Done when:

- No file under `src/components/ui/` outputs an `ix-`/`nx-`/`in-` class except `icon.tsx`.
- All existing tests pass from their new place; `/intents` unchanged.

## T03 · Icons and `styles.css` primitives

Status: done — Icon (all 4 prototype sets, family prop), AssetIcon, AppLogo, Button/IconButton (+dark, iconEnd), Segmented, Pill, Avatar, EntityChip; 74 tests. Icon markup now exactly the prototype’s (Tailwind size classes dropped). Naming rule in architecture §7.
Depends on: T02
Parallel: no
Route: —
Prototype source: `app.js` `ICONS` ~L24 and `icon()` ~L57; `intents.js` `IP` ~L116, `img()` ~L10, `logo()` ~L60; `agents.js` `P` ~L10; `ask.js` `I` ~L27; `styles.css` `.btn` ~L142, `.seg` ~L99, `.pill` ~L304, `.avatar` ~L81, `.chip` ~L202
Build: `src/components/ui/icon.tsx` (add `family`, add every prototype inline icon by its prototype name; same paths; keep existing names working), `asset-icon.tsx`, `app-logo.tsx`, `button.tsx` (`.btn`), `segmented.tsx` (`.seg`), `pill.tsx`, `avatar.tsx`, `entity-chip.tsx`; tests for `Segmented` (aria-pressed, onChange) and `Button` variants.
Reuse: existing `Icon`
Data: —
Done when:

- `<Icon name="userPlus" />` renders `<svg class="i" viewBox="0 0 24 24">` with the prototype's path; `family="ix-i"` renders the Intents variant.
- `AppLogo name="Stripe"` renders `/assets/logos/stripe.png`; an unknown name renders the letter tile.
- Tests pass.

## T04 · Data foundations: result type, URL builders, sample core

Status: done — api/types.ts, routes.ts (URL builders + URL types), sample/core.ts (typed port of data.js, checked against it in a vm test), sample/result.ts; 103 tests. Differs: customRange labels in UTC. Sidebar "Blocked intents" link still ?filter=threats (fix in T09).
Depends on: T01
Parallel: no
Route: —
Prototype source: `data.js` (all); `intents.js` `BASE` ~L65 (demo clock)
Build:

- `src/lib/api/types.ts` (`ApiResult`, `ApiError`); `client.ts` re-exports them.
- `src/lib/routes.ts`: `homeHref`, `intentsHref`, `intentHref`, `agentsHref`, `agentHref`, `askHref` (§1). Tests.
- `src/lib/sample/core.ts`: typed port of `data.js` (`rng`, `PEOPLE`, `TEAM`, `INTENTS`, `ALL_AGENTS`, `ALL_APPS`, `AGENT_RISK`, `APP_RISK`, `RANGES`, `customRange`, `scaled`, `largestRemainder`, `synthIntent`) + `DEMO_NOW`. `src/lib/sample/result.ts`: `sampleResult(data, now)`. Tests.

Reuse: `src/lib/api/client.ts`
Data: this task creates it
Done when:

- Tests pin: 24h split `[2892, 1157, 771]`, `ALL_AGENTS.length === 1284`, `ALL_APPS.length === 214`, `largestRemainder([2892,1157,771])` sums to 100, `synthIntent('blocked', 3)` equals the prototype's (copy the value from the browser console).
- No `server-only` import in `src/lib/sample/`.

## T05 · Sign-in guard in Proxy

Status: done — src/proxy.ts guards everything except api, login, assets, prototype, live-*.js, metadata; next.config redirects() removed; SESSION_COOKIE in session-cookie.ts; e2e/auth.spec.ts. Differs: unknown routes now redirect signed-out visitors to /login instead of 404.
Depends on: T01
Parallel: no
Route: all `(app)` routes
Prototype source: — (`next.config.ts` `redirects`)
Build: `src/proxy.ts` (cookie `agentdna_session` missing → `/login`, matcher per §8); remove that entry from `next.config.ts` `redirects`. `e2e/helpers.ts` (`signIn(context)` sets a dummy cookie). `e2e/auth.spec.ts`: signed-out `/intents` and `/` go to `/login`.
Reuse: `src/lib/api/session.ts` (cookie name: export it instead of repeating the string)
Data: —
Done when:

- Signed out: `/`, `/intents`, `/agents` redirect to `/login`; `/login`, `/api/health`, `/assets/*`, `/prototype/index.html` do not.
- Signed in: `/` still shows the prototype.
- `pnpm test:e2e` passes the new spec.

## T06 · Overlay host: toasts and confirm dialog

Status: done — components/overlays (OverlayProvider, useToast, useConfirm, Dialog, Scrim, Esc order via useOverlayLayer), components/workspace (WorkspaceProviders, ShortcutsHandler) wrapped around AppShell; 195 tests. Differs: dialog adds aria-modal/labelledby, focus trap and focus return.
Depends on: T03
Parallel: no
Route: all
Prototype source: `app.js` `toast` ~L586, `confirmDialog` ~L572, scrims ~L549–L583, Escape order ~L958; `styles.css` `.scrim` ~L293, `.dialog` ~L364, `.toasts` ~L372
Build: `src/components/overlays/overlay-provider.tsx`, `use-toast.ts`, `dialog.tsx` + `use-confirm.ts`, `scrim.tsx`; `src/components/workspace/workspace-providers.tsx` mounted in `src/app/(app)/layout.tsx`; `src/components/workspace/shortcuts-handler.tsx` (Esc order only for now). Tests: toast with Undo runs undo and shows "Undone"; confirm resolves true/false; Esc closes the dialog first.
Reuse: `ui/Button`
Data: —
Done when:

- `toast(msg)` shows `.toast` in `.toasts[aria-live=polite]` for 3.2 s (6 s with Undo).
- Confirm dialog is `role="alertdialog"`, focuses the action button, closes on scrim click and Esc.
- Tests pass.

## T07 · Popover and menu primitives

Status: todo
Depends on: T06
Parallel: no
Route: all
Prototype source: `app.js` `openPop`/`closePop` ~L479–L493 (placement, flip above, clamp to 8px, outside mousedown), context menu at cursor ~L527–L545; `styles.css` `.pop` ~L267, `.mi` ~L272, `.cbx` ~L280
Build: `src/components/overlays/popover.tsx` (`Popover`, `MenuTitle`, `MenuItem`, `MenuSearch`, `MenuDivider`), `use-popover.ts` (one open at a time, toggle when the same anchor is clicked). Tests: placement maths (pure function), outside click closes, Esc closes, ↑/↓ moves focus between items.
Reuse: —
Data: —
Done when:

- Opening one popover closes the other; clicking the anchor again closes it.
- A popover near the bottom edge opens above its anchor, like the prototype.
- Tests pass.

## T08 · Tooltip

Status: todo
Depends on: T06
Parallel: no
Route: all
Prototype source: `app.js` tooltip ~L406–L475 (`showTip`, `showTipAt`, `data-tt`, hides on scroll); `styles.css` `.tip` ~L250
Build: `src/components/overlays/tooltip.tsx` (`useTooltip`, `<Tip text>`); focus shows it too (`focusin`, ~L955). Test: hover and focus show it, scroll hides it.
Reuse: —
Data: —
Done when:

- `<Tip text="Assigned to Dana">` shows a `.tip.show` with `.tt` above the element, clamped to the viewport.
- `showPoint(x, y, html)` places it like `showTip` (14px right, 10px above).

## T09 · Sidebar as in the prototype

Status: todo
Depends on: T07
Parallel: no
Route: all
Prototype source: `app.js` `renderShell` ~L77–L102; `case 'workspace'`, `case 'account'`, `case 'nav'` ~L930–L955; `setView` ~L990
Build: `src/components/layout/sidebar.tsx`, `sidebar-link.tsx`, `src/config/navigation.ts` (all items, §1 sidebar table, counts), account button + account menu (Home view radios → `localStorage` + `data-view` on `<html>`; Profile / Keyboard shortcuts / Sign out toasts), workspace menu (switching toasts), not-designed items toast. Palette/Inbox/Finance-apps actions are wired to no-ops with `// T13/T14/T15` TODOs. Update `sidebar.test.tsx`.
Reuse: `Icon`, `Popover`, `useToast`
Data: hard-coded like the prototype (user "Hari Krishnan · Security analyst", Approvals 3)
Done when:

- Markup matches `renderShell` (`.ws`, `.nav`, `.nav-label`, `.count`, `.dot`, `.account`), current page has `aria-current="page"`.
- Clicking Apps shows "Apps isn’t part of this Home prototype".
- Account menu checkmark follows the saved Home view after reload.

## T10 · Demo actions store and Assign menu

Status: todo
Depends on: T07
Parallel: no
Route: all
Prototype source: `app.js` state `S` ~L60 (`assign`, `resolved`, `paused`, `restricted`, `owners`, `crit`, `inboxRead`); `assignPop` ~L767; `case 'assign'` ~L866
Build: `src/components/workspace/demo-actions.tsx` (`DemoActionsProvider`, `useDemoActions`; each change returns an `undo`), `assign-menu.tsx`; `src/lib/sample/workspace.ts` `getTeam()`; server function `src/app/(app)/_actions/team.ts`. Tests: assign → undo restores; search filters the team; Enter picks the first.
Reuse: `Popover`, `useToast`
Data: `getTeam()` (sample)
Done when:

- Assign menu matches the prototype (search input "Assign to…", `.mi.tall` rows with avatar, role, check on current, "Unassign" when assigned).
- Toast text matches: "Assigned INC-48231 to Arjun Rao · logged" with Undo.

## T11 · Intent drawer

Status: todo
Depends on: T10, T08
Parallel: no
Route: overlay
Prototype source: `app.js` `intentDrawerHTML` ~L598–L631, `openDrawer` ~L549, `case 'resolve'`, `crit-revoke`, `crit-assign` ~L866–L890; `styles.css` `.drawer` ~L295, `.meta-grid`, `.callout`, `.timeline`
Build: `src/components/overlays/drawer.tsx`; `src/components/workspace/intent-drawer.tsx`; `useDrawer()` in the overlay provider; `getIntentDetail({ id })` in `src/lib/sample/workspace.ts` + server function. Tests: resolve → Reopen; critical resolve asks to confirm; revoke shows the destructive dialog.
Reuse: `Drawer`, `Pill`, `EntityChip`, `AssignMenu`, `useConfirm`
Data: `getIntentDetail` (sample)
Done when:

- Drawer for `int_crit01` matches the prototype: crumb, status/severity pills, prompt, meta grid, "Why this needs you", timeline, footer buttons.
- Agent/app chips open the entity drawer (wired in T12, stub until then); "Open in Intents" goes to `/intents`.
- Esc and scrim close it; focus starts on the close button.

## T12 · Agent / app drawer

Status: todo
Depends on: T11
Parallel: no
Route: overlay
Prototype source: `app.js` `entityDrawerHTML` ~L635–L671, `case 'pause'`, `case 'set-owner'` ~L895–L905
Build: `src/components/workspace/entity-drawer.tsx`; `getEntityDetail({ kind, name, range })` + server function. Tests: pause asks to confirm and shows "Paused" pill; set owner via Assign menu.
Reuse: `Drawer`, `AssignMenu`, `useConfirm`, `useDemoActions`
Data: `getEntityDetail` (sample)
Done when:

- `agent-7f3a` drawer shows "No owner · Assign owner", outcomes bar, apps it used, recent intents (each opens the intent drawer).
- "Open in Agents" goes to `/agents/<id>`; "Open in Apps" toasts (Q1).

## T13 · “View all” sheet

Status: todo
Depends on: T12
Parallel: no
Route: overlay
Prototype source: `app.js` `renderSheet` ~L675–L722, `openSheet` ~L560, `case 'page'`, `case 'sheet-risk'`, `case 'view-finance'`; `styles.css` `.sheet` ~L332, `.lt` ~L342
Build: `src/components/overlays/sheet.tsx`, `src/components/workspace/view-all-sheet.tsx`, `getIntentSheetPage`, `getEntitySheetPage` + server functions; wire sidebar "Finance apps". Tests: search resets to page 1; pager disables at ends; risk filter toggles.
Reuse: `Sheet`, `ui/Button`
Data: `getIntentSheetPage`, `getEntitySheetPage` (sample)
Done when:

- "Finance apps" opens "Finance apps 4 · in the last 24h" with the 4 apps; rows open the app drawer.
- Search focuses on open; "No results for “x”" row when empty; "1–25 of N" and "Page 1 of M".

## T14 · Command palette

Status: todo
Depends on: T12
Parallel: no
Route: overlay (⌘K, `/`)
Prototype source: `app.js` `openPalette`/`renderPalette`/`closePalette` ~L725–L760, keyboard ~L958–L975; `styles.css` `.palette` ~L353
Build: `src/components/workspace/command-palette.tsx`; `searchWorkspace({ q })` + server function; initial items (no query) passed from `(app)/layout`; commands: "Show the last 24 hours/7 days/30 days" → `homeHref({ range })`, "Show blocked/open intents" → Home, "Inspect the critical incident" → intent drawer, "Pause/Resume live updates" → stub for T22; wire sidebar Search and ⌘K, `/` (not while typing). Tests: ↑/↓ wraps within list, Enter runs, Esc closes, typing filters groups (Intents, Agents, Apps, Commands).
Reuse: `OverlayProvider`, drawers
Data: `searchWorkspace` (sample)
Done when:

- Markup matches (`.pin`, `.pres`, `.grp`, `.mi.active`, `.pfoot`); active row scrolls into view.
- ⌘K toggles; `/` opens it except when focus is in an input.

## T15 · Inbox menu

Status: todo
Depends on: T12
Parallel: no
Route: overlay
Prototype source: `app.js` `INBOX`, `inboxPop`, `updateInbox` ~L825–L838
Build: `src/components/workspace/inbox-menu.tsx`; `getInbox()`; sidebar Inbox count from `inboxRead`. Test: clicking an item marks it read, lowers the count and opens its drawer; "Mark all as read" toasts "Inbox cleared".
Reuse: `Popover`, `useDemoActions`, drawers
Data: `getInbox` (sample)
Done when:

- Popover is left-aligned, 340px, with unread dots; count hides at 0.

---

## Home `/`

## T16 · Home sample data

Status: done — sample/home.ts (parseHomeRange, customRangeError, getIntentSummary, getIncidents, getEntityRanking, getMetrics), checked against app.js in a vm; 32 tests. Follows the prototype where T21 disagrees (Logins without IDP not scaled for custom ranges).
Depends on: T04
Parallel: yes (new file `src/lib/sample/home.ts` only)
Route: /
Prototype source: `app.js` `range` ~L68, `INCIDENTS`/`HIT`/`INC_CATS` ~L247–L282, `renderIntentsRight` sorting ~L291, `entities`/`ticksFor`/`activeCounts`/`ranked` ~L320–L378, `METRICS` ~L344
Build: `src/lib/sample/home.ts`: `getIntentSummary({ range })`, `getIncidents({ range, category, sort })`, `getEntityRanking({ kind, range, mode, risk })`, `getMetrics({ range })`, `parseHomeRange(searchParams)` (24h/7d/30d or from/to, max 90 days). Tests pin numbers.
Reuse: `src/lib/sample/core.ts`
Data: this task
Done when:

- Tests: 7d incidents total `7236 + 4404`; "Whitelist Error" count at 24h is 368; top agent by "Most used" at 24h is Code Assist Agent; Logins without IDP at 30d is 512; ticks always sum to the strip size.

## T17 · Home route, header and date range

Status: todo
Depends on: T16, T09
Parallel: no
Route: /
Prototype source: `app.js` `renderShell` main part ~L104–L117, `renderHeader` ~L120, `customPop` ~L794–L823, `setRange` ~L762
Build:

- `src/app/(app)/(home)/page.tsx` (`<Main>`, `TopBar title="Home"` with `RangeControl`, `.content` with `section.card.intents#intents` holding `.left`/`.right`, `.lower` with `#agents`, `#apps` and 4 `.card.metric`), `loading` fallback shaped like it.
- Empty stub components with TODOs, one file each, for T18–T21: `_components/intents-gauge.tsx`, `incidents-list.tsx`, `entity-card.tsx`, `metric-card.tsx`.
- `src/components/workspace/range-control.tsx` (seg 24h/7d/30d + Custom popover: presets, From/To, errors "Pick both dates.", "“From” must be on or before “To”.", "Pick 90 days or fewer.").
- `next.config.ts`: `/` rewrite gets `missing: [{ type: "cookie", key: "adna_preview" }]` (§8). `#app` gets `no-next`.
- `e2e/home.spec.ts` (with the preview cookie).

Reuse: `Segmented`, `Popover`, `routes.ts`
Data: `parseHomeRange`, `getIntentSummary` (for the label)
Done when:

- With `adna_preview=1`, `/` renders the React Home shell; without it, the prototype.
- `/?range=7d` marks 7d pressed; Custom applies `?from&to` and the button shows "12 Nov – 26 Nov".
- Range control tests pass; e2e passes.

## T18 · Home: Intents gauge card (left)

Status: todo
Depends on: T17, T08
Parallel: yes (`(home)/_components/intents-gauge.tsx` only)
Route: /
Prototype source: `app.js` `renderIntentsLeft` ~L130–L160, `gaugeTicks`/`paintGauge`/`animateGauge` ~L162–L199, gauge hover `gaugeSegAt` + `setHot` ~L424–L475, `case 'legend'`, `crit-reopen`; `styles.css` `.gauge-*` ~L114, `.crit` ~L129
Build: `intents-gauge.tsx` (client): 60 tick SVG, eased animation between ranges, segment hover tooltip + dim/hot, legend buttons (hover sets hot; click flashes the card, Q3), critical line with "Inspect" (wired in T43; until then a TODO) and resolved state with Reopen; `useAnimatedNumber`, `useFlash` in `src/lib/hooks/`. Tests: tick split for a known range; aria-label text.
Reuse: `useTooltip`, `useDemoActions` (crit state)
Data: `getIntentSummary`
Done when:

- Matches the prototype at 24h and 30d: "4,820 in the last 24h", 60% value, caption, three legend buttons with counts and percents.
- Switching range animates the needle/ticks instead of jumping.

## T19 · Home: Incidents list (right)

Status: todo
Depends on: T17, T10
Parallel: yes (`(home)/_components/incidents-list.tsx` only)
Route: /
Prototype source: `app.js` `renderIntentsRight` ~L291–L314, `assignIcon` ~L286, `listTip` ~L418, `case 'inc-cat'`, `case 'inc-sort'` ~L913
Build: `incidents-list.tsx` (client): `.ihead` with Sort popover (Newest/Severity), `.ipills` categories with counts, 4 rows (`.itr`: risk tag, error + prompt, agents → apps with "red"/"nr" marks and list tooltips, time, assign icon), `.ifoot` "4 of 1,928 incidents" and "View all incidents" (inert, Q2). Tests: category filter, sort order.
Reuse: `AssignMenu`, `useTooltip`, `Popover`
Data: `getIncidents`
Done when:

- Rows, pills and footer text match the prototype for each category at 24h and 7d.
- Assign from a row shows the avatar in the row and the toast with Undo.

## T20 · Home: Agents and Apps cards

Status: todo
Depends on: T17, T08
Parallel: yes (`(home)/_components/entity-card.tsx` only)
Route: /
Prototype source: `app.js` `renderEntity` ~L380–L403, `case 'mode'`, `case 'risk'`, risk/bar tooltips ~L450–L465
Build: `entity-card.tsx` (client, `kind` prop): head + "View all" (inert, Q2), total, desc, 100-tick risk strip (select a tier → `.has-sel`/`.sel`), keys, ranked rows with 3-part bars and "Most used/Most incidents" toggle, footer "5 of 1,284 agents" or "… · Clear". Initial mode from `?agents=incidents`.
Reuse: `useTooltip`, `useDemoActions` (owners)
Data: `getEntityRanking`
Done when:

- Both cards match the prototype at 24h and 30d, including hover tooltips on ticks and bars.
- Selecting "Critical" then "Clear" returns to the full list.

## T21 · Home: metric cards

Status: todo
Depends on: T17
Parallel: yes (`(home)/_components/metric-card.tsx` only)
Route: /
Prototype source: `app.js` `METRICS` ~L344, `renderMetrics` ~L351
Build: `metric-card.tsx` (server component): title, big number + unit, desc, 48-tick strip, keys.
Reuse: —
Data: `getMetrics`
Done when:

- The four cards match at 24h, 7d and a custom range ("Logins without IDP" 214 / 388 / scaled).

## T22 · Home: keyboard, live updates, saved view

Status: todo
Depends on: T18, T19, T20, T21, T14
Parallel: no
Route: /
Prototype source: `app.js` keyboard ~L958–L975 (1/2/3), live `setInterval` ~L977–L987, `toggleLive` ~L765, `case 'view-agents'`, `flash` ~L764
Build: Home shortcuts 1/2/3 (only when no overlay is open and not typing); live simulation on 24h (client state added on top of server numbers, paused when the tab is hidden); palette "Pause/Resume live updates"; `?agents=incidents` flashes `#agents`. Tests for the shortcut guard.
Reuse: `useShortcut`, `useFlash`
Data: —
Done when:

- Pressing 2 goes to `/?range=7d`; not while the palette or a drawer is open.
- On 24h the total and tab counts rise every ~6 s and stop after "Pause live updates".

---

## Intents list `/intents`

## T23 · Intents list: load every page; tab and range in the URL

Status: todo
Depends on: T04, T02
Parallel: no
Route: /intents
Prototype source: `public/live-data.js` (paging, cap, parallelism, row mapping); `intents.js` `showList` ~L422, `RANGES`/`WITHIN_MIN` ~L95, `whenTest` ~L96, tabs ~L428
Build: `getAllIntents()` in `src/lib/api/intents.ts` (+ tests with a mocked `apiGet`); `page.tsx` reads `?tab` and `?range` (Zod, defaults `all`/`all`); `intents-view.tsx`: tabs All/Blocked/Warning/Successful with client-side counts, title per tab, "Showing 50 of N · Show 50 more" (client), range options incl. "All time"; delete `actions.ts` paging and the `notSupported` states for things this task enables; `navigation.ts` saved view → `/intents?tab=blocked`; `e2e/intents.spec.ts`.
Reuse: `ix/*`, `_lib.ts`, `use-table-view.ts`
Data: `getAllIntents` (API)
Done when:

- Warning tab works; `?tab=blocked` loads with Blocked selected; tab changes update the URL without a full reload.
- Empty state text from the prototype ("No intents match …") and the API error states still render.
- Tests and e2e pass.

## T24 · Intents list: search and “When” chip

Status: todo
Depends on: T23
Parallel: yes (`src/app/(app)/intents/` excluding `[intentId]`)
Route: /intents
Prototype source: `intents.js` `visibleRows` ~L192 (search fields), `whenPop` ~L663–L705, `whenLabel` ~L105, `renderChips` ~L528, `case 'reset'`
Build: filter logic in `_lib.ts` (pure: `matchesSearch`, `whenTest`), search input (`/` focuses, Esc clears then blurs), When chip + popover (within range, on / before / after / between days with calendar, reset), "Reset" link when not default. Tests for the pure functions.
Reuse: `ix/SearchInput`, `ix/Chip`, `ix/Popover`
Data: rows from T23
Done when:

- Searching "stripe" filters by app, agent, prompt, owner, code and label like the prototype.
- "Between Dec 1 – Dec 3" shows on the chip and filters rows.

## T25 · Intents list: filters

Status: todo
Depends on: T24
Parallel: yes (`src/app/(app)/intents/` excluding `[intentId]`)
Route: /intents
Prototype source: `intents.js` `PROPS`/`OPS`/`ruleTest`/`chipText` ~L146–L175, `filterMenu` ~L550, `chipPop` ~L565, `advPop` ~L594, `toggleCritical` ~L706
Build: rule model + tests in `_lib.ts`; Filter button with count, filter menu, one chip per rule with its popover, advanced filter ("N rules", Where/And/Or), `C` toggles "Severity: Critical".
Reuse: `ix/Chip`, `ix/Popover`
Data: rows from T23
Done when:

- Each property type works (select is/is not, text contains/doesn’t, number ≥ ≤ = > <); chip text matches `chipText`.
- Advanced Or/And give the prototype's results on the same rows (unit tests).

## T26 · Intents list: sort and group by

Status: todo
Depends on: T25
Parallel: yes (`src/app/(app)/intents/` excluding `[intentId]`)
Route: /intents
Prototype source: `intents.js` `SORTP` ~L176, `sortArrow`, `sortPop` ~L625, `case 'sort'` (header click), `groupOf` ~L357, `fPop` group ~L470
Build: multi-sort popover (add, reorder, direction, remove), sort chip ("Newest first" / "2 sorts"), header click toggles, group by None/Result/Severity/Created by with group headers. Tests for comparator chains.
Reuse: `ix/DataTable` groups, `ix/Popover`
Data: rows from T23
Done when:

- Sorting by Severity then When matches the prototype's order; clicking the active header flips it.
- Grouping shows `.ix-g` headers with counts.

## T27 · Intents list: layouts, keyboard, export, open a row

Status: todo
Depends on: T26
Parallel: yes (`src/app/(app)/intents/` excluding `[intentId]`)
Route: /intents
Prototype source: `intents.js` `showClassic`/`classicRow` ~L364–L420, `editPop` ~L487, `keysPop` ~L516, `exportCSV` ~L521, keyboard ~L1166–L1176
Build: Classic layout (third layout in Edit view, `V` cycles apps → code → classic), shortcuts popover, J/K/↑/↓ row focus, Enter opens, rows/“View” link to `intentHref(id)`, Export CSV of the visible rows with the prototype's columns and file name `intents-<range>.csv`. Tests: keyboard focus movement; CSV header and one row.
Reuse: `ix/*`, `src/lib/csv.ts`
Data: rows from T23
Done when:

- All three layouts match the prototype; Edit view column toggles, density, Reset view work and persist.
- Clicking a row goes to `/intents/<intentID>`.

---

## Page of one intent `/intents/[intentId]`

## T28 · Intent page: route, header, canvas

Status: todo
Depends on: T03, T23
Parallel: yes (`src/app/(app)/intents/[intentId]/` only)
Route: /intents/[intentId]
Prototype source: `intents.js` `showIntent` ~L873–L895, `genEdgesSVG` ~L897, `renderStage` ~L908–L933, zoom `case 'zoom'`; `public/live-intent.js` `loadIntent` (messages); `intents.css` `.in-dh`, `.in-canvas`, `.in-node`, `.in-hl`
Build: `page.tsx` (`PageProps<'/intents/[intentId]'>`, Suspense, `getIntentInfo` + `toIntentPage`; 401 → `/login`; 403/404/no hops → the live-intent.js messages under the breadcrumb), `loading.tsx`, `_components/intent-view.tsx` (client: hop, mode, zoom, playing state), `canvas.tsx` (edges, overlay for current hop, keys, nodes `.on`, labels blue/warn/red, legend, zoom 50–150%), header breadcrumb back to `/intents` + Export toast. Stub files for T29/T30: `details-card.tsx`, `timeline.tsx`, `hop-panel.tsx`, `playback.tsx`. `e2e/intent.spec.ts`.
Reuse: `AssetIcon`, `src/lib/intent-page/*`
Data: `getIntentInfo` (API)
Done when:

- A real intent's canvas matches what `/` draws for the same id today (open both side by side).
- Unknown id shows "This intent doesn’t exist." with the breadcrumb.

## T29 · Intent page: details card and timeline

Status: todo
Depends on: T28
Parallel: yes (`details-card.tsx`, `timeline.tsx` only)
Route: /intents/[intentId]
Prototype source: `intents.js` `detailsHTML` ~L943–L968, `legsBox` ~L970, `hopRow` ~L978, `trackSVG` ~L990, `timelineHTML` ~L999–L1011, `bindTrack` ~L1013; `public/live-intent.js` `legsBox`
Build: pills (review status, result), Mark reviewed (toast "Saving reviews isn’t connected yet", Q7), callout with "Open hop N", prompt, facts, inventory rows (go to hop / Resources tab), tabs Chain of custody / Resources, track slider (pointer drag, ←/→, `role="slider"`), hop list with credential info toggles. Tests: slider keyboard; picking nearest hop from x.
Reuse: `AssetIcon`
Data: `IntentPage` model
Done when:

- Clicking a hop row selects it on the canvas and opens the hop panel (T30); the current row scrolls into view.

## T30 · Intent page: hop panel and playback

Status: todo
Depends on: T28
Parallel: yes (`hop-panel.tsx`, `playback.tsx` only)
Route: /intents/[intentId]
Prototype source: `intents.js` `panelHTML` ~L1052–L1086, `credSection` ~L1022, `renderPlay`/`setHop`/`togglePlay` ~L1088–L1111, keyboard ~L1176; `public/live-intent.js` `credSection`, `tags`, `callout`, `rawSize`
Build: hop panel (back to Chain of custody, step n of N, title, meta, tags, callout, Ask ADNA toast "Ask ADNA isn’t connected to live data yet", Full view toast, Credential legs, Message Readable/JSON, Metadata with copy buttons, Raw data toggle + copy), playback bar (prev, play/pause 900 ms / speed 1×/2×/4×, next), keys ←/→/J/K, Space, Esc (panel → details → list).
Reuse: `useToast`
Data: `IntentPage` model
Done when:

- Play steps through every hop and stops at the last; Esc from the panel returns to details, Esc again goes to `/intents`.
- Copy buttons toast "Copied".

---

## Agents `/agents`

## T31 · Agents sample data

Status: done — sample/agents.ts (getAgents, getFleetOverview, getAgent, filterAgents, AGENT_SORTS, agentActivity), slug ids with -2/-3 on repeats, checked against agents.js in a vm; 19 tests. Times in UTC; sparklines computed per visible row, not in getAgents.
Depends on: T04
Parallel: yes (new file `src/lib/sample/agents.ts` only)
Route: /agents
Prototype source: `agents.js` `M` ~L41, `POLICY` ~L64, `policyOf` ~L86, `meta` ~L100, `rows` ~L111, `SORTS`/`filtered` ~L118, `fleetSeries` ~L178, `credsOf` ~L295, `intentsOf` ~L307, `series` ~L371
Build: `getAgents({ range })`, `getFleetOverview({ range })`, `getAgent({ id, range })` (detail, credentials, intents, series, policy versions with markdown), `filterAgents(rows, query)` (pure); unique ids (§5). Tests.
Reuse: `src/lib/sample/core.ts`
Data: this task
Done when:

- Tests pin: Code Assist Agent's policy has 3 restricted lines in the current version; `getAgents` at 30d has 1,284 rows with unique ids; default sort is "Most interactions".

## T32 · Agents list: overview and table

Status: todo
Depends on: T31, T07
Parallel: yes (`src/app/(app)/agents/` only)
Route: /agents
Prototype source: `agents.js` `showList` ~L260–L290, `overviewHTML` ~L191–L242, `tableHTML` ~L244–L258, `filtersPop` ~L522, `case 'team'`, `case 'showmore'`
Build: `page.tsx` (URL state per §6, Suspense), header range seg, title block, overview (KPIs, activity chart, most incidents, by team buttons), toolbar (Filters popover: teams, has incidents, no owner; search; sort select; Table/Cards seg), table rows linking to `agentHref(id, query)`, "Show 12 more". `e2e/agents.spec.ts`.
Reuse: `Segmented`, `Popover`, `ui/Button`
Data: `getAgents`, `getFleetOverview`
Done when:

- Matches the prototype at 30d (default) and 24h; filters, search and sort update the URL and the count "N agents".
- "Upload policy" / "View policy" buttons exist (wired in T36).

## T33 · Agents list: cards view

Status: todo
Depends on: T32
Parallel: yes (`src/app/(app)/agents/` only)
Route: /agents
Prototype source: `agents.js` `card` ~L156–L176, `spark` ~L187
Build: `_components/agent-card.tsx` (`.ag-card`, sparkline, owner, caps, policy/details buttons), grid with "No agents match.".
Reuse: —
Data: `getAgents`
Done when:

- `?view=cards` matches the prototype, keyboard Enter on a card opens the agent.

## T34 · Agent detail page

Status: todo
Depends on: T31, T06
Parallel: yes (`src/app/(app)/agents/[agentId]/` only)
Route: /agents/[agentId]
Prototype source: `agents.js` `showAgent` ~L386–L450, `chartFrom` ~L380, `case 'prev'/'next'`, `case 'pause'`, `case 'copy'`
Build: `page.tsx` (`PageProps<'/agents/[agentId]'>`, `notFound()` for unknown ids), header crumb + "n / N" + Previous/Next over the filtered list from the query + range seg, head (tile, name, Paused tag, description, Ask ADNA → T43 TODO, Pause/Resume via demo store + toast), activity box with chart, About box (copy agent ID), Policy side box; stub `_components/agent-tabs.tsx` for T35.
Reuse: `useDemoActions`, `useToast`, `Segmented`
Data: `getAgent`, `getAgents` (for prev/next)
Done when:

- Previous/Next walk the same order as the list with the same filters; disabled at the ends.

## T35 · Agent detail: tabs and intent drawer

Status: todo
Depends on: T34
Parallel: yes (`src/app/(app)/agents/[agentId]/` only)
Route: /agents/[agentId]
Prototype source: `agents.js` `tabsHTML` ~L324–L369, `openIntentDrawer` ~L452–L476, `case 'tab'`, `credint`, `revoke`, `intmore`, `polver`
Build: tabs Intents / Credentials / Policy history; credential filter on intents ("Only intents that used …" + clear); revoke credential (confirm + toast); show 10 more; agents' own intent drawer (`.ag-drawer`, copy intent ID).
Reuse: `useConfirm`, `useToast`
Data: `getAgent`
Done when:

- Clicking a credential's intent count switches to Intents filtered by it.

## T36 · Policy drawer

Status: todo
Depends on: T34
Parallel: yes (`src/app/(app)/agents/` only)
Route: /agents, /agents/[agentId]
Prototype source: `agents.js` `renderDrawer` ~L477–L497, `openPolicy` ~L498–L518
Build: `_components/policy-drawer.tsx` shared by list and detail (in `src/app/(app)/agents/_components/`): Readable/Markdown seg, version history, older-version banner, Copy, Download `<hash>.md`, no-policy state with Upload toast (Q17).
Reuse: `Segmented`, `useToast`
Data: `getAgent` (policy versions)
Done when:

- "View policy" from the list and from the detail opens the same drawer; Download saves the markdown.

---

## Ask ADNA `/ask`

## T37 · Ask: engine core, provider and page shell

Status: todo
Depends on: T06, T04
Parallel: no
Route: /ask
Prototype source: `ask.js` `ENT` ~L54, `detect` ~L78, data ~L95–L120, `route` ~L628–L723, `build` ~L725, `toConvo`/`toLand` ~L823–L845, `send` ~L862, `renderAnswer` ~L846, `pin` ~L856, `A_fallback` ~L575, `open`/`close`/`newChat` ~L1152–L1206
Build: `src/lib/sample/ask/types.ts` (`Answer`: kind, ctx, think, title, meta, head, headRight, body blocks, follow-ups), `detect.ts`, `route.ts` (returns `{ answer, memory }`; unknown kinds → fallback for now), `index.ts` `askAdna`; server function `src/app/(app)/_actions/ask.ts`; `src/components/workspace/ask-provider.tsx` (thread, mode land/convo, busy, memory, `ask(q)`, `newChat()`); `src/app/(app)/ask/page.tsx` + `_components/` (header with New chat ⌘⇧O, landing greeting, static land cards, thread turn with user bubble, "thinking" shimmer 850–1300 ms, answer frame with meta/head words/follow-ups); sidebar Ask ADNA wired. Stub `_components/answers/*.tsx` per family for T40–T42. Tests: `detect` and `route` (one question per answer kind maps to the right kind). `e2e/ask.spec.ts`.
Reuse: `Main`, `TopBar`
Data: `askAdna` (sample)
Done when:

- Typing a question shows the user turn, the thinking line, then an answer; follow-up buttons ask again.
- Leaving `/ask` and coming back keeps the thread; New chat returns to the landing.

## T38 · Ask: composer

Status: todo
Depends on: T37
Parallel: yes (`src/app/(app)/ask/_components/composer*` only)
Route: /ask
Prototype source: `ask.js` `composerHTML` ~L706, `value`/`normalize`/`caretCtx` ~L992–L1027, mention menu `buildItems`/`openMenu`/`moveMenu`/`chooseMenu` ~L1029–L1111, `tool` ~L1112, `wireComposer` ~L1126
Build: contenteditable composer with `@` (team, agent, person) and `#` (app) menus, non-editable tags, tools (Filter, @, #), send enabled only with text, Enter sends, Shift+Enter newline, `/` focuses, hero slot on landing vs dock slot in conversation. Tests: value() turns tags into "@Finance"; menu ↑/↓/Enter/Esc.
Reuse: `ENT` from T37
Data: —
Done when:

- Typing "@fin" offers Finance, Finance Ops Agent, Finance Report Agent; picking one inserts a tag.

## T39 · Ask: chart blocks and landing motion

Status: todo
Depends on: T37
Parallel: yes (`src/app/(app)/ask/_components/blocks/*`, `landing*` only)
Route: /ask
Prototype source: `ask.js` `bars` ~L121, `strip` ~L137, `donut` ~L144, `legend` ~L155, `srows` ~L159, `erows` ~L168, `card`/`vt`/`lrows` ~L163–L167, `cmpRows` ~L349, dots ~L760–L808, `countUp` ~L799
Build: block components for every body block type in `types.ts`; landing dots canvas (still frame with reduced motion), count-up on land cards. Component tests render each block from a fixture.
Reuse: —
Data: —
Done when:

- Each block renders the prototype's markup for its fixture; dots stop when the conversation starts.

## T40 · Ask: app, agent and people answers

Status: todo
Depends on: T39
Parallel: yes (`src/lib/sample/ask/answers-app.ts`, `ask/_components/answers/app.tsx` only)
Route: /ask
Prototype source: `ask.js` `A_app` (list/bars/pie + `swapMode`) ~L174, `A_agent` ~L198, `A_teams` ~L265, `A_spike` ~L285, `A_whitelist` ~L310, `A_compare` ~L356, `A_person` ~L376, `A_teamWhy` ~L449, `A_appsUse` ~L457
Build: answer builders (data, no HTML) + renderers; view toggle Top errors / Per day / Error share swaps the answer in place with the height animation. Tests per builder.
Reuse: blocks from T39
Data: `askAdna`
Done when:

- "GitHub incidents", "How did this change over the week?", "Compare with other teams" give the prototype's heads and numbers.

## T41 · Ask: security answers and their actions

Status: todo
Depends on: T39
Parallel: yes (`src/lib/sample/ask/answers-security.ts`, `ask/_components/answers/security.tsx` only)
Route: /ask
Prototype source: `ask.js` `A_weak` ~L210, `A_seven` ~L227, `A_investigate` ~L240, `A_owners` ~L253, `A_untrusted` ~L320, `A_whyCritical` ~L332, `A_incident` ~L407, `A_history` ~L426, `A_access` ~L434, `cardDefault` ~L466, `A_row` ~L476, `A_creds` ~L538, `A_idp` ~L552, `A_approvals` ~L562, `wireActions` ~L955–L990 (assign, review, revoke, *all, inspect, entity)
Build: builders + renderers; action buttons turn into done state with the prototype's toasts; inspect/entity open the drawers. Tests per builder.
Reuse: blocks, drawers, `useToast`
Data: `askAdna`
Done when:

- "What happened with the critical incident?" and "Which credentials are compromised?" match the prototype, including "Revoke all" marking every row.

## T42 · Ask: rankings, report and schedule

Status: todo
Depends on: T39
Parallel: yes (`src/lib/sample/ask/answers-report.ts`, `ask/_components/answers/report.tsx`, `report-panel.tsx` only)
Route: /ask
Prototype source: `ask.js` `rankList`/`rankCard`/`A_rank` ~L490–L537, `A_schedule` ~L387, `A_report` ~L396, `reportData` ~L584, `openReport`/`closeReport` ~L898–L915, `case 'rankview'`, `rep-open`, `share`, `export`, `unsched`
Build: rank cards with table/chart toggle; report answer + side report panel (`.ask-report`) with share/export toasts; schedule answer with remove. Tests per builder.
Reuse: blocks
Data: `askAdna`
Done when:

- "Which agents need my attention?" shows the rank card; "Make a report" opens the side panel and Close shuts it.

## T43 · Ask from other screens

Status: todo
Depends on: T38, T40, T41, T42, T22, T34
Parallel: no
Route: /, /agents/[agentId], /ask
Prototype source: `app.js` `askContext` ~L505–L525, `contextmenu` ~L527–L545, `case 'ask-crit'`, `ctx-ask`, `ctx-type`; `ask.js` `attachHome` ~L1181, `askAbout` ~L1191, `askFromOutside` ~L1174, `attachCard`/`detach`/`wireDrag` ~L916–L952; `agents.js` `case 'ask'`
Build: right-click "Ask about …" menu on Home (cards, rows, pills, metrics; not inside drawers, inputs); `AskProvider.about(ctx, q)` + navigate to `/ask`; attached context card in the composer (drag a land card in, detach ×); Home critical line "Inspect" asks "What happened with the critical incident?"; agent detail "Ask ADNA" asks "Why does <agent> have incidents <range>?".
Reuse: `Popover` (at a point), `AskProvider`
Data: —
Done when:

- Right-clicking an incident row offers "What happened here?" and "Who should own it?"; choosing one opens `/ask` and answers with that row as context (`A_row`).

---

## Switch-over

## T44 · Serve the React app at `/`

Status: todo
Depends on: T22, T27, T30, T33, T35, T36, T43, T15, T13
Parallel: no
Route: all
Prototype source: —
Build: `next.config.ts` per §8 end state (no rewrites, no redirects); delete `public/live-data.js`, `public/live-intent.js`, `src/app/api/intents/`, `src/app/api/intent-info/` and their uses; README "How the app works now" rewritten for the React app (prototype stays at `/prototype/index.html` for reference); e2e: drop the preview cookie from `home.spec.ts`.
Reuse: —
Data: —
Done when:

- Signed in, `/` shows the React Home without any cookie; every sidebar link lands on a React screen or its toast.
- `pnpm validate`, `pnpm build` and `pnpm test:e2e` pass.
- `/prototype/index.html` still shows the original.
