# What the dashboard needs from the API

Every page now uses the API. This lists what is still missing: what would make pages faster, and the parts of
the design that are left out because no endpoint has the data. Paths are relative to `/dashboard/v1`.

## 1. Most important: page size and date range on lists

The API has almost no counts per date range, so pages load whole lists, 10 rows at a time, and count themselves.
With 551 intents that is up to 56 requests for one page.

| Endpoint                                         | Add                                | Why                                               |
| ------------------------------------------------ | ---------------------------------- | ------------------------------------------------- |
| `GET /intent-list`                               | `pageSize` (max 100), `from`, `to` | Home, Incidents, Tools and Users count intents    |
| `GET /threats-list`                              | `pageSize` (max 100), `from`, `to` | All incident numbers                              |
| `GET /agents-list`, `/tools-list`, `/users-list` | `pageSize` (max 100)               | Names, search and sorting need the whole list     |
| `GET /agents-creation-requests-list`             | `pageSize` (max 100), `status`     | The sidebar shows the pending count on every page |
| `GET /agent-intents`                             | `pageSize` (max 100), `from`, `to` | Agent page                                        |

`pageSize` needs no change in the dashboard: it already sends `pageSize=100` and follows `totalPages`. Keep the
newest-first order. `from` and `to` are RFC 3339 times; tell the frontend when they exist.

### Bugs that show in the dashboard

- **Lists skip and repeat rows.** `GetToolsByOrg` (`db/service.go`) sorts by `total_interactions` only. Tools with
  the same number can then be on two pages, while another tool is on none. Fix: `ORDER BY total_interactions DESC,
t.did`. `GetUsersByOrg` has the same problem for users without a DID: `ORDER BY u.did, u.email`. The lists sorted
  by time need the ID as second key too. The dashboard drops the repeats, but can't show the skipped rows.
- **Scores never answer when the CBAC service is down.** `fetchAgentLHIScores` (`handler/handler.go`) uses
  `http.Post`, which has no timeout, so `/agent-lhi-scores` and `/tool-agent-scores` hang. Fix: an `http.Client`
  with a timeout of about 5 seconds. The dashboard shows the page without waiting for them.

## 2. New fields on existing endpoints

| Endpoint                                                | Field                                                                | Brings back                                                                        |
| ------------------------------------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `GET /intent-list`, `/agent-intents` → `intentsList[]`  | `agents: { did, name }[]`                                            | Agent names in intent lists; intents per agent and user                            |
| `GET /intent-list` → `intentsList[]`                    | `outcome: "successful" \| "flagged" \| "blocked"`                    | Home's split between "completed with incident" and "blocked"                       |
| `GET /threats-list` → `threatsList[]`                   | `severity`, `intentTitle`, `initiatorDID`, `initiatorName`, `apps[]` | Incidents without loading intents and `/top-threats` too                           |
| `GET /agents-list` → `agentsList[]`                     | `description`, `team`, `risk`, `revoked`, `policyUpdatedAt`          | Agents table: Risk, Team, Policy updated, the Revoked tag of agents that never ran |
| `GET /agent-info` → `applicationsInteracted[]`          | `access: "read" \| "write"`                                          | What an agent may do in an app                                                     |
| `GET /agent-info` → `credentials.list[]`                | `holder: "user" \| "agent"`                                          | "Holds its own key" warning                                                        |
| `GET /agent-policy-history` → `history[]`               | `author`, `summary`                                                  | Who changed a policy, and what                                                     |
| `GET /users-list` → `usersList[]`                       | `status`, `team`, `lastActive`, `dids`                               | Users table: Revoked, Team, everyone's last activity                               |
| `GET /tools-list`, `/tool-info`                         | `type`, `host`, `description`                                        | Tools table and tool page                                                          |
| `GET /resource-info` → `credentials.list[]`             | `agents: { did, name }[]`, `userCount`, `lastUsedAt`                 | App page without one request per credential                                        |
| `GET /agents-creation-requests-list` → `requestsList[]` | `decidedBy`, `decidedAt`, `creatorName`                              | "Decided by" in Approvals                                                          |
| `GET /observability-graph`                              | `agentAgentEdges[]` (like `agentAppEdges`)                           | Links between agents before a person is picked                                     |

## 3. Counts per date range

- `GET /agents-list?range=24h|7d|30d`: `totalInteractions`, `totalThreats` and intents for the range. Today the
  Agents table shows calls to apps, because only those exist per range (`/observability-graph`).
- `GET /agent-info?range=`: interactions and incidents per hour or day. Brings back the incident rate chart.
- `GET /interactions/series`: `range=30d`. Home then can show traffic next to incidents.
- The `/observability-*` endpoints with `from` and `to`, for Home's custom dates.

## 4. New endpoints

| Feature                            | Suggestion                                                                                        |
| ---------------------------------- | ------------------------------------------------------------------------------------------------- |
| Assign an incident to a teammate   | `POST /assign-incident { threatID, email \| null }`, and `assignee` in `/threats-list`            |
| Inbox                              | `GET /notifications`, `POST /notifications/read { ids }`                                          |
| Pause and resume an agent          | `POST /pause-agent`, `POST /resume-agent { agent_did }`, and `paused` in `/agent-info`            |
| Choose which agents may use an app | `POST /update-resource-agents { resourceID, agentDIDs }`, and `allowedAgents` in `/resource-info` |
| Search prompts and users           | `/search`: match `intents` on the prompt, and return `users`                                      |
| One approval request               | `GET /agent-request?requestID=` instead of loading the whole list                                 |

## 5. Questions

- `/agent-lhi-scores` and `/tool-agent-scores`: are scores 0–1 or 0–100? They are shown as they arrive.
- CBAC codes 3301 and 3302 (before: 3201, 3302, 3404 and 3406) mean the call was allowed. If they are stored as
  threats, as the old ones were, every incident count includes them. `handler/observability.go` calls that a bug. Should they count?

## 6. Security, for the API's owner

- `GET /admins/:id` has no admin check, and its lists cover every organization.
- `POST /authorize-action` needs no login and calls a URL chosen by the caller once an action is allowed.
- For an admin, `/threats-list` and the `/observability-*` queries don't filter by organization in the SQL
  (`GetThreatsByOrg`, `GetObservabilityHops`, `GetOrgUserRegistry`). With more than one organization, admins
  would see each other's data.
