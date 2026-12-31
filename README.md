# AgentDNA — Frontend

Next.js 16 (App Router, Turbopack, Cache Components) · React 19 · TypeScript (strict) · Tailwind CSS 4

## Requirements

- Node.js `>= 22.12` (see `.nvmrc`; run `nvm use`)
- pnpm `10` (`corepack enable` picks up the pinned version from `package.json`)

## Getting started

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Open http://localhost:3000.

## Scripts

| Script               | What it does                                                   |
| -------------------- | -------------------------------------------------------------- |
| `pnpm dev`           | Dev server (Turbopack)                                         |
| `pnpm build`         | Production build (`output: "standalone"`)                      |
| `pnpm start`         | Run the standalone production server (run `pnpm build` first)  |
| `pnpm lint`          | ESLint, zero warnings allowed                                  |
| `pnpm typecheck`     | Generate route types, then `tsc --noEmit`                      |
| `pnpm format`        | Prettier (with Tailwind class sorting)                         |
| `pnpm test`          | Unit/component tests (Vitest + Testing Library)                |
| `pnpm test:coverage` | Unit tests with coverage report in `coverage/`                 |
| `pnpm test:e2e`      | Playwright E2E against a production build                      |
| `pnpm validate`      | lint + typecheck + format check + unit tests (run before a PR) |

First E2E run only: `pnpm exec playwright install chromium`.

## How the app works now

Every screen of the design is a React page under [`src/app/(app)`](<src/app/(app)>). Signed-out visitors go to
`/login` ([`src/proxy.ts`](src/proxy.ts)).

All pages show data from the dashboard API: see [How a page gets its data](#how-a-page-gets-its-data). Parts of the
design the API has no data for are left out and listed in [`docs/api-requests.md`](docs/api-requests.md).

The earlier HTML prototype is still there, in [`public/prototype`](public/prototype):

- `/prototype-live` shows it with the signed-in person's real intents ([`public/live-data.js`](public/live-data.js)
  and [`public/live-intent.js`](public/live-intent.js), marked `LIVE DATA` in its `intents.js`).
- `/prototype/index.html` shows it with sample data.

Nothing in the React pages depends on it, except that `/api/intents` and `/api/intent-info` exist for its two scripts.

## Project structure

```
src/
  app/                 Routes (App Router)
    (app)/             Pages with the sidebar, one folder per screen
    api/intents/       Intents for `public/live-data.js`
    api/intent-info/   One intent for `public/live-intent.js`
    api/health/        Liveness probe used by Docker / load balancers
    error.tsx          Route-level error boundary
    global-error.tsx   Root-layout error boundary
    not-found.tsx      404 page
    robots.ts          /robots.txt
    sitemap.ts         /sitemap.xml
  components/ui/       Primitives that output `styles.css` classes (`.btn`, `.seg`, `.pill` …) and `Icon`
  components/ix/       Intents list widgets that output `intents.css` classes (`ix-btn`, `ix-card`, `ix-tbl`, `nx-chip` …)
  components/layout/   App frame: `AppShell`, `Sidebar`, `Main`, `TopBar`, `PageContent`
  components/ix/grid/  `DataGrid`: the table with filters, sorting, grouping and columns used by every list
  components/report/   Parts of report pages: summary cards, trend charts, profile header, intent panel
  components/overlays/ Menus, side panel, dialogs, toasts, tooltips
  components/workspace/ Search (⌘K) and account menus
  config/navigation.tsx Sidebar items
  config/site.ts       Site-wide constants (name, URL, description)
  lib/api/             Dashboard API: one file per resource, with its response schema
  lib/intent-page/     Turns an intent's interactions into what its page shows
  lib/                 Framework-agnostic helpers (e.g. `cn`)
  env.ts               Validated environment variables
e2e/                   Playwright tests
```

Unit tests live next to the code they test as `*.test.ts(x)`.

## Building a page

1. Create `src/app/(app)/<name>/page.tsx`. It gets the sidebar automatically.
2. Wrap it in `<Main variant="…">` (the screen's `<main>`: `in` Intents, `ag` Agents, `ask` Ask, none for Home).
   Start it with `<TopBar title="…" className="…">`; page actions go inside as children. Put the rest in `<PageContent>`.
3. Add it to [`src/config/navigation.tsx`](src/config/navigation.tsx).

[`incidents`](<src/app/(app)/incidents>) is a good page to copy: data function, server page, client view with a `DataGrid`.

### How a page gets its data

Each page has one function in [`src/lib/api`](src/lib/api), e.g. [`incidents.ts`](src/lib/api/incidents.ts). It
combines the API's answers into what the page shows. Pages share these loaders, so their numbers agree:

| File                                                                           | What it loads                                                       |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| [`threats.ts`](src/lib/api/threats.ts)                                         | Every incident since a moment, with its intent, severity and check  |
| [`intents.ts`](src/lib/api/intents.ts)                                         | Every intent since a moment, and single pages for the Intents list  |
| [`activity.ts`](src/lib/api/activity.ts)                                       | Who called which agent and app in a date range (`/observability-*`) |
| [`registry.ts`](src/lib/api/registry.ts), [`people.ts`](src/lib/api/people.ts) | Every agent, tool and person                                        |
| [`account.ts`](src/lib/api/account.ts)                                         | Who is signed in, and whether they are an admin                     |

The API has few counts per date range, so pages load the lists and count. [`pages.ts`](src/lib/api/pages.ts) follows
a list's pages until the range starts. It already asks for 100 items per page; most lists still answer 10.
[`docs/api-requests.md`](docs/api-requests.md) lists what the API would need to make this faster and to bring back
parts of the design that have no data.

Changes (approve, revoke, …) are Server Functions in [`actions.ts`](src/lib/api/actions.ts). Client Components run
them with `useSave()` ([`use-save.ts`](src/components/overlays/use-save.ts)), which shows the result and offers Undo;
the page then reloads its data.

### Working without the backend

[`e2e/mock-api.mjs`](e2e/mock-api.mjs) answers like the API, with made-up data. The Playwright tests use it.

```bash
node e2e/mock-api.mjs
AGENTDNA_API_URL=http://localhost:9099 pnpm dev   # in another terminal; sign in with any details
```

`DataTable` takes a list of columns and any row type. Columns contain functions, so define them in a
Client Component:

```tsx
const columns: Column<Agent>[] = [
  { id: "name", header: "Agent", width: "1fr", cell: (agent) => agent.name },
];

<DataTable
  label="Agents"
  columns={columns}
  groups={[{ rows: agents }]}
  getRowKey={(agent) => agent.id}
  minWidth={720}
/>;
```

Add `onColumnReorder` to let people move columns by dragging a header (or Alt + ← →), and `onColumnHide` to let
them drop a `hideable` column on the bin. Intents remembers both per browser; see
[`use-table-view.ts`](<src/app/(app)/intents/_components/use-table-view.ts>).

### Styles

The design comes from the HTML prototype. Its stylesheets are in [`src/styles/prototype`](src/styles/prototype),
**unchanged**: don't edit or reformat them. Components output the prototype's markup and class names, so those
files style them. They are imported once, in [`src/app/layout.tsx`](src/app/layout.tsx), in the prototype's
order. [`fonts.css`](src/styles/fonts.css) points the prototype's font names at the `next/font` variables. [`accent.css`](src/styles/accent.css)
adds the design's accent colours, last, and repeats them for markup that differs from the design's. The
prototype's images are in [`public/assets`](public/assets).

Component folders are named after the stylesheet family their markup belongs to:

- [`src/components/ui`](src/components/ui): primitives that output `styles.css` classes (`.btn`, `.seg`, `.pop`,
  `.mi`, `.pill` …): `Button`, `Segmented`, `Pill`, `Avatar`, `EntityChip`, plus `AssetIcon` and `AppLogo` (the
  prototype's images). `Icon` lives here too, with every prototype inline icon under its prototype name: it
  outputs `.i` by default; Intents screens pass `family="ix-i"`.
- [`src/components/ix`](src/components/ix): the Intents list widgets (`Button`, `Card`, `Chip`, `DataTable`, `Tabs`,
  `SearchInput`, `Badge`, `AppTile`, `Avatar`, `Popover`). They output `intents.css` classes (`ix-btn`, `ix-card`,
  `ix-tbl`, `nx-chip`, `in-pop ix-pop` …). `grid/` works on every screen.
- [`src/components/layout`](src/components/layout): the app frame.

## Dashboard API

Data is fetched on the server with `apiGet` ([`src/lib/api/client.ts`](src/lib/api/client.ts)). It checks each
response against a Zod schema and returns either `{ ok: true, data }` or `{ ok: false, error }`.
See [`intents.ts`](src/lib/api/intents.ts) for an example.

The API needs a signed-in session. `/login` signs in and keeps the session in an HttpOnly cookie, which `apiGet`
sends with every request ([`session.ts`](src/lib/api/session.ts)). [`src/proxy.ts`](src/proxy.ts) sends requests
without the session cookie to `/login` (every page route; not `/login`, `/signup`, `/api`, `/assets`, `/prototype`). It only
checks that the cookie exists. In Playwright, `signIn(context)` from `e2e/helpers.ts` sets one for the mock API.

`/login` and `/signup` are one screen, [`src/app/(auth)`](<src/app/(auth)>). Members sign in with an emailed code or a
password, admins with a username and password. New accounts join `AGENT_DNA_BETA`. The API has no
code for sign-up, so "Confirm your email" uses the password-reset one: the account starts with a random password, and
gets the chosen one with the right code.

## Environment variables

All variables are declared and validated with Zod in [`src/env.ts`](src/env.ts). The build fails if they are invalid.
Always import `env` from `@/env` instead of reading `process.env`.

- Server-only vars go in `server` and cannot be read in client components.
- Browser-exposed vars must start with `NEXT_PUBLIC_`, go in `client`, and be listed in `experimental__runtimeEnv`. They are **inlined at build time**.
- Add every new variable to `.env.example`.
- Set `SKIP_ENV_VALIDATION=true` to bypass validation (e.g. building a generic image).

## Conventions

- **Commits** follow [Conventional Commits](https://www.conventionalcommits.org) (`feat:`, `fix:`, `chore:` …), enforced by commitlint.
- **Pre-commit**: Husky runs lint-staged (ESLint `--fix` + Prettier on staged files).
- **Server Components by default**; add `"use client"` only where interactivity is needed.
- **Caching**: Cache Components is enabled. Data is dynamic by default. Opt into caching with `"use cache"` + `cacheLife`. Wrap request-time data in `<Suspense>`.
- **Typed routes** are on: `<Link href>` is type-checked against real routes.
- This Next.js version differs from older docs. Check `node_modules/next/dist/docs/` (see `AGENTS.md`).

## Deployment

### Docker

```bash
docker build -t agentdna-fe --build-arg NEXT_PUBLIC_APP_URL=https://app.example.com .
docker run -p 3000:3000 -e AGENTDNA_API_URL=https://api.example.com/dashboard/v1 agentdna-fe
```

`AGENTDNA_API_URL` is required: without it, a production server answers everything, `/api/health` included, with
an error. It must be `https`, except on `localhost`.

Multi-stage build on `node:22-alpine`. The image runs the standalone server as a non-root user and has a `HEALTHCHECK` on `/api/health`.
Pass `NEXT_PUBLIC_*` values as build args. Pass server secrets as runtime env vars (`-e` / your orchestrator). Never bake them into the image.

### Dev VM

Every push to `v1` runs [`deploy-dev.yml`](.github/workflows/deploy-dev.yml). If lint, typecheck, format check and unit
tests pass, it builds the app on GitHub, copies it to the dev VM and restarts the PM2 process `agentdna-dashboard-v2`,
which serves https://dashboard-dev.agentdna.io. [`deploy-dev.sh`](scripts/deploy-dev.sh) does the VM part: if the new
build doesn't answer, it puts the previous one back and the run fails.

It needs two settings in GitHub (Settings → Secrets and variables → Actions):

- Secret `DEV_VM_SSH_KEY`: private key that can sign in to the VM as `root`.
- Variable `DEV_VM_HOST_KEY`: the VM's public host key, `ssh-ed25519 AAAA…`.

Server env vars stay on the VM, in PM2 or in `.env` files next to the running build; deploys keep them. Without an
`AGENTDNA_API_URL` there, the deploy adds the dev API's.

### Vercel

Works out of the box. Set the environment variables in the project settings, `AGENTDNA_API_URL` included.

## Security

- Security headers (HSTS, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and a baseline CSP) are set in [`next.config.ts`](next.config.ts).
- `X-Powered-By` is disabled.
- A strict nonce-based CSP is not enabled. It would force dynamic rendering of every page. See `node_modules/next/dist/docs/app/guides/content-security-policy.md` if you need one.

## CI

`.github/workflows/ci.yml` runs on every PR and on pushes to `main`:

- lint, typecheck, format check, and unit tests with coverage
- production build
- Playwright E2E
- Docker image build

Dependabot keeps npm packages, GitHub Actions, and the Docker base image up to date.
