import "server-only";

import { cache } from "react";
import { z } from "zod";

import { getAccount } from "@/lib/api/account";
import { getAllPages } from "@/lib/api/pages";
import { getPeople, nameOfDid, personByDid } from "@/lib/api/people";
import { getAgentRecords, getToolRecords } from "@/lib/api/registry";
import type { ApiResult } from "@/lib/api/types";

const requestSchema = z.object({
  requestID: z.string(),
  requestType: z.enum(["deploy_agent", "agent_access"]),
  policy: z.string(),
  creatorDID: z.string(),
  agentDID: z.string(),
  agentName: z.string(),
  requestInfo: z.string(),
  status: z.enum(["pending", "approved", "rejected"]),
  createdAt: z.iso.datetime({ offset: true }),
});
type RequestRecord = z.infer<typeof requestSchema>;

export type ApprovalStatus = RequestRecord["status"];

export type ApprovalRequest = {
  id: string;
  /** To deploy a new agent, or to use an existing one. */
  type: RequestRecord["requestType"];
  /** Empty when the requester didn't give one. */
  agentId: string;
  /** The agent's name. */
  name: string;
  createdBy: string;
  requestedMinutesAgo: number;
  status: ApprovalStatus;
  /** In Markdown. Empty when the request came without one. */
  policy: string;
  /** What the requester wrote with it. */
  info: string;
  /** The agent already runs, so it has its own page. */
  isRunning: boolean;
  /** Only the requester can edit it, while it is pending. */
  canEdit: boolean;
};

export type Approvals = {
  requests: ApprovalRequest[];
  /** Whether the signed-in person can approve and reject. */
  canDecide: boolean;
};

export type ApprovalDetail = {
  request: ApprovalRequest;
  canDecide: boolean;
  /** Every request, for Previous, Next and "Next request". */
  queue: QueuedRequest[];
  /** App names to look for in the policy. */
  knownApps: string[];
};
export type QueuedRequest = Pick<ApprovalRequest, "id" | "name" | "status" | "requestedMinutesAgo">;

/** Every request the signed-in person may see: all of them for an admin, else their own. */
export const getRequests = cache(async (): Promise<ApiResult<RequestRecord[]>> => {
  const result = await getAllPages(
    "/agents-creation-requests-list",
    "requestsList",
    requestSchema,
    { idOf: ({ requestID }) => requestID },
  );
  if (result.ok) return { ...result, data: result.data.items };
  // Someone without a DID can't have made a request.
  if (result.error === "no_did") return { ok: true, data: [], receivedAt: Date.now() };
  return result;
});

/** Everything the Approvals list shows. */
export async function getApprovals(): Promise<ApiResult<Approvals>> {
  const [requests, account, people, agents] = await Promise.all([
    getRequests(),
    getAccount(),
    getPeople(),
    getAgentRecords(),
  ]);
  if (!requests.ok) return requests;
  if (!account.ok) return account;

  // The list also works without names and links.
  const person = personByDid(people.ok ? people.data : []);
  const running = new Set(agents.ok ? agents.data.items.map(({ agentID }) => agentID) : []);
  return {
    ...requests,
    data: {
      canDecide: account.data.is_admin,
      requests: requests.data.map((request) => ({
        id: request.requestID,
        type: request.requestType,
        agentId: request.agentDID,
        name: request.agentName || "Unnamed agent",
        createdBy: nameOfDid(person(request.creatorDID), request.creatorDID),
        requestedMinutesAgo: Math.max(
          0,
          (requests.receivedAt - Date.parse(request.createdAt)) / 60_000,
        ),
        status: request.status,
        policy: request.policy,
        info: request.requestInfo,
        isRunning: running.has(request.agentDID),
        canEdit:
          request.status === "pending" &&
          request.creatorDID !== "" &&
          request.creatorDID === account.data.did,
      })),
    },
  };
}

/** Everything the page of one request shows. `not_found` when there is no request with this id. */
export async function getApproval(id: string): Promise<ApiResult<ApprovalDetail>> {
  const [approvals, tools] = await Promise.all([getApprovals(), getToolRecords()]);
  if (!approvals.ok) return approvals;
  const { requests, canDecide } = approvals.data;
  const request = requests.find((item) => item.id === id);
  if (!request) return { ok: false, error: "not_found" };
  return {
    ...approvals,
    data: {
      request,
      canDecide,
      queue: requests.map(({ id, name, status, requestedMinutesAgo }) => ({
        id,
        name,
        status,
        requestedMinutesAgo,
      })),
      knownApps: tools.ok ? tools.data.items.map(({ toolName }) => toolName).filter(Boolean) : [],
    },
  };
}
