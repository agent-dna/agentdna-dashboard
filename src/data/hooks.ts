import { useEffect, useState } from "react";
import * as api from "./api";
import { listUsers, type OrgUser } from "../api/users";
import { fetchAgentPolicyHistory, type PolicyHistory } from "../api/policy";
import type {
  Agent,
  Tool,
  Intent,
  Interaction,
  TimeSeries,
  HeatmapRow,
  LogEntry,
  IntentParticipant,
  HomeMetrics,
} from "../types";

export interface AsyncState<T> {
  data: T;
  loading: boolean;
  error: Error | null;
  refetch: () => void;
}

function useAsync<T>(fn: () => Promise<T>, initial: T, deps: unknown[] = []): AsyncState<T> {
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<{ data: T; loading: boolean; error: Error | null }>({
    data: initial,
    loading: true,
    error: null,
  });
  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));
    fn()
      .then((data) => {
        if (!cancelled) setState({ data, loading: false, error: null });
      })
      .catch((error: Error) => {
        if (!cancelled) setState({ data: initial, loading: false, error });
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);
  return { ...state, refetch: () => setNonce((n) => n + 1) };
}

export const useUsers = (page = 1) =>
  useAsync<OrgUser[]>(() => listUsers(page).then((r) => r.usersList || []), [], [page]);
export const useAgents = (page = 1) => useAsync<Agent[]>(() => api.fetchAgents(page), [], [page]);
export const useAgentsPaged = (page = 1) =>
  useAsync<api.PagedAgentsResult>(
    () => api.fetchAgentsPaged(page),
    { items: [], total: 0, page: 1, pageSize: 10, totalPages: 1 },
    [page],
  );
export const useTools = (page = 1) => useAsync<Tool[]>(() => api.fetchTools(page), [], [page]);
export const useToolsPaged = (page = 1) =>
  useAsync<api.PagedToolsResult>(
    () => api.fetchToolsPaged(page),
    { items: [], total: 0, page: 1, pageSize: 10, totalPages: 1 },
    [page],
  );
export const useIntents = (page = 1) => useAsync<Intent[]>(() => api.fetchIntents(page), [], [page]);
export const useIntentsPaged = (page = 1, { enrich = true }: { enrich?: boolean } = {}) =>
  useAsync<api.PagedIntentsResult>(
    () => api.fetchIntentsPaged(page, { enrich }),
    { items: [], total: 0, page: 1, totalPages: 1, pageSize: 10 },
    [page, enrich],
  );
export const useInteractions = (page = 1) => useAsync<Interaction[]>(() => api.fetchInteractions(page), [], [page]);
export const useInteractionsPaged = (page = 1) =>
  useAsync<api.PagedInteractionsResult>(
    () => api.fetchInteractionsPaged(page),
    { interactions: [], total: 0, totalPages: 1, page: 1, pageSize: 0 },
    [page],
  );
export const useAlerts = (page = 1) => useAsync<Interaction[]>(() => api.fetchAlerts(page), [], [page]);
export const useThreatEventsPaged = (page = 1, limit = 10) =>
  useAsync<api.PagedThreatEvents>(
    () => api.fetchThreatEvents(page, limit),
    { items: [], total: 0, page: 1, pageSize: limit, totalPages: 1 },
    [page, limit],
  );
export const useTopThreats = () => useAsync<api.TopThreat[]>(api.fetchTopThreats, []);
export const useIntentThreats = (intentId: string) =>
  useAsync<api.IntentThreat[]>(() => api.fetchIntentThreats(intentId), [], [intentId]);
export const useThreatByID = (threatId: string | undefined) =>
  useAsync<api.ThreatByID | null>(() => api.fetchThreatByID(threatId || ""), null, [threatId]);
export const useThreatsListPaged = (page = 1) =>
  useAsync<api.PagedThreatsList>(
    () => api.fetchThreatsList(page),
    { items: [], total: 0, page: 1, pageSize: 10, totalPages: 1 },
    [page],
  );
export const useHomeMetrics = (page = 1) =>
  useAsync<HomeMetrics>(
    () => api.fetchHomeMetrics(page),
    { agentCount: 0, appCount: 0, intentCount: 0, interactionsCount: 0, threatCount: 0, page: 1, agentList: [], agentCount24hChange: 0, appCount24hChange: 0, intentCount24hChange: 0, interactionsCount24hChange: 0, threatCount24hChange: 0 },
    [page],
  );
export const useAgentsAppsMetrics = () =>
  useAsync<api.AgentsAppsMetrics>(
    api.fetchAgentsAppsMetrics,
    { topAgents: [], topApps: [], metrics: { totalInteractions: 0, totalThreats: 0, totalAgents: 0, totalApps: 0, avgReliability: 0 } },
  );
export const useSeries = (range: "24h" | "7d" | "30d") =>
  useAsync<TimeSeries>(() => api.fetchSeries(range), { total: [], safe: [], threats: [] }, [range]);
export const useHeatmap = () => useAsync<HeatmapRow[]>(api.fetchHeatmap, []);

export const useAgent = (id: string) =>
  useAsync<Agent | null>(() => api.fetchAgent(id), null, [id]);
export const useIntent = (id: string) =>
  useAsync<Intent | null>(() => api.fetchIntent(id), null, [id]);
export const useAgentInteractions = (id: string) =>
  useAsync<Interaction[]>(() => api.fetchAgentInteractions(id), [], [id]);
export const useAgentIntents = (id: string) =>
  useAsync<Intent[]>(() => api.fetchAgentIntents(id), [], [id]);
export const useAgentTools = (id: string) =>
  useAsync<api.AgentToolLink[]>(() => api.fetchAgentTools(id), [], [id]);
export const useAgentToolInfo = (agentId: string, toolId: string) =>
  useAsync<api.AgentToolDetail | null>(
    () => api.fetchAgentToolInfo(agentId, toolId),
    null,
    [agentId, toolId],
  );
export const useIntentInteractions = (id: string) =>
  useAsync<Interaction[]>(() => api.fetchIntentInteractions(id), [], [id]);

export const useIntentInteractionsPaged = (id: string, page: number) =>
  useAsync<api.PagedIntentInteractionsResult>(
    () => api.fetchIntentInteractionsPaged(id, page),
    { interactions: [], total: 0, totalPages: 1, page: 1 },
    [id, page],
  );
export const useIntentParticipants = (id: string) =>
  useAsync<IntentParticipant[]>(() => api.fetchIntentParticipants(id), [], [id]);
export const useLogs = (kind: "agent" | "intent", id: string) =>
  useAsync<LogEntry[]>(() => api.fetchLogs(kind, id), [], [kind, id]);

/** A user's page (/user-info), or an admin's (/admins/:id) — the same response either way. */
/** A user's /user-info by email or DID (an admin's /admins/:id with kind "admin"). */
export const useUserInfo = (
  userID: string,
  interactionsPage = 1,
  intentsPage = 1,
  threatsPage = 1,
  agentsPage = 1,
  kind: "user" | "admin" = "user",
) =>
  useAsync<api.UserDetailResult | null>(
    () =>
      (kind === "admin" ? api.fetchAdminInfo : api.fetchUserInfo)(userID, interactionsPage, intentsPage, threatsPage, agentsPage),
    null,
    [userID, interactionsPage, intentsPage, threatsPage, agentsPage, kind],
  );

export const useAgentPolicyHistory = (id: string) =>
  useAsync<PolicyHistory | null>(
    () => (id ? fetchAgentPolicyHistory(id).catch(() => null) : Promise.resolve(null)),
    null,
    [id],
  );

export const useIntentDiagram = (id: string) =>
  useAsync<api.IntentDiagram | null>(() => api.fetchIntentDiagram(id), null, [id]);


export const useToolInfo = (nameOrDid: string, interactionsPage = 1, intentsPage = 1) =>
  useAsync<api.ToolDetailResult | null>(
    () => api.fetchToolInfo(nameOrDid, interactionsPage, intentsPage),
    null,
    [nameOrDid, interactionsPage, intentsPage],
  );

// Waits for a resolved toolDID; the backend only matches on the DID, not the tool name.
/** /tool-info for an app known by DID, falling back to its name (see fetchToolInfoByDidOrName). */
export const useToolInfoByDidOrName = (did: string, name?: string) =>
  useAsync<api.ToolDetailResult | null>(() => api.fetchToolInfoByDidOrName(did, name), null, [did, name]);
export const useResourcesPaged = (page = 1, pageSize = 10, trustStatus?: api.TrustStatus) =>
  useAsync<api.PagedResources>(
    () => api.fetchResources(page, pageSize, trustStatus),
    { items: [], total: 0, page: 1, pageSize, totalPages: 1 },
    [page, pageSize, trustStatus],
  );
export const useResourceInfo = (resourceID: string, intentsPage = 1, credentialsPage = 1) =>
  useAsync<api.ResourceInfo | null>(
    () => (resourceID ? api.fetchResourceInfo(resourceID, { intentsPage, credentialsPage }) : Promise.resolve(null)),
    null,
    [resourceID, intentsPage, credentialsPage],
  );
/** The credentials a user, admin or agent presented, a page at a time. */
export const usePresentedCredentials = (owner: api.CredentialOwner, page = 1) =>
  useAsync<api.PagedPresentedCredentials>(
    () => (owner.id ? api.fetchPresentedCredentials(owner, page) : Promise.resolve({ items: [], total: 0, page: 1, pageSize: 10, totalPages: 0 })),
    { items: [], total: 0, page: 1, pageSize: 10, totalPages: 0 },
    [owner.kind, owner.id, page],
  );
/** Several intents at once (each from the cached /intent-info); a failed one comes back as null. */
export const useIntentsByIds = (ids: string[]) =>
  useAsync<(Intent | null)[]>(
    () => Promise.all(ids.map((id) => api.fetchIntent(id).catch(() => null))),
    [],
    [ids.join(",")],
  );
export const useCredentialsPaged = (page = 1, pageSize = 10, status?: api.CredentialStatusValue) =>
  useAsync<api.PagedCredentials>(
    () => api.fetchCredentials(page, pageSize, status),
    { items: [], total: 0, page: 1, pageSize, totalPages: 1 },
    [page, pageSize, status],
  );
export const useCredentialInfo = (credentialID: string, intentsPage = 1) =>
  useAsync<api.CredentialInfo | null>(
    () => (credentialID ? api.fetchCredentialInfo(credentialID, intentsPage) : Promise.resolve(null)),
    null,
    [credentialID, intentsPage],
  );
export const useAppCredentials = (appDID: string | undefined) =>
  useAsync<api.AppCredentials | null>(() => (appDID ? api.fetchAppCredentials(appDID) : Promise.resolve(null)), null, [appDID]);
export const useToolAgentScores = (toolDID: string | undefined) =>
  useAsync<api.ToolAgentScore[]>(
    () => (toolDID ? api.fetchToolAgentScores(toolDID) : Promise.resolve([])),
    [],
    [toolDID],
  );
