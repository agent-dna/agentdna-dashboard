"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { apiPost } from "@/lib/api/client";
import type { ApiResult } from "@/lib/api/types";

/*
 * Every change a person can make. A Server Function is a public endpoint, so each one checks its input;
 * whether the person may do it is decided by the API. `null` means it is saved, a text says why not.
 */

export type ChangeResult = string | null;

const id = z.string().min(1).max(2000);

async function finish(request: Promise<ApiResult<unknown>>): Promise<ChangeResult> {
  const result = await request;
  if (result.ok) {
    refresh();
    return null;
  }
  switch (result.error) {
    case "unauthorized":
      return redirect("/login");
    case "forbidden":
      return "Your account isn’t allowed to do this.";
    case "not_found":
      return "It doesn’t exist any more.";
    case "rejected":
      return result.message || "The API refused this change.";
    default:
      return "Couldn’t save it. Try again.";
  }
}

export async function reviewIntent(intentID: string, isReviewed: boolean) {
  const status = z.boolean().parse(isReviewed) ? "Acknowledged" : "Unreviewed";
  return finish(apiPost("/update-intent-status", { intentID: id.parse(intentID), status }));
}

const credentialStatus = z.enum(["active", "flagged", "compromised"]);

export async function setCredentialStatus(
  credentialID: string,
  status: z.infer<typeof credentialStatus>,
) {
  return finish(
    apiPost("/update-credential-status", {
      credentialID: id.parse(credentialID),
      status: credentialStatus.parse(status),
    }),
  );
}

const trustStatus = z.enum(["Unreviewed", "Flagged", "Trusted"]);

export async function setResourceTrust(resourceID: string, status: z.infer<typeof trustStatus>) {
  return finish(
    apiPost("/update-resource-trust-status", {
      resourceID: id.parse(resourceID),
      trustStatus: trustStatus.parse(status),
    }),
  );
}

export async function setAgentRevoked(agentDID: string, isRevoked: boolean) {
  return finish(
    apiPost(z.boolean().parse(isRevoked) ? "/revoke-agent" : "/unrevoke-agent", {
      agent_did: id.parse(agentDID),
    }),
  );
}

export async function setUserActive(email: string, isActive: boolean) {
  return finish(
    apiPost("/update-user-status", {
      email: z.email().parse(email),
      is_active: z.boolean().parse(isActive),
    }),
  );
}

/** Keep the request limits in `next.config.ts` above this. */
const MAX_POLICY_BYTES = 10 * 1024 * 1024;

export async function uploadAgentPolicy(agentDID: string, file: File): Promise<ChangeResult> {
  const policy = z.instanceof(File).parse(file);
  if (!/\.(md|txt)$/i.test(policy.name)) return "Choose a .md or .txt file.";
  if (policy.size > MAX_POLICY_BYTES) return "The file is larger than 10 MB.";
  const form = new FormData();
  form.set("agentDID", id.parse(agentDID));
  form.set("file", policy);
  return finish(apiPost("/upload-agent-policy", form));
}

const requestType = z.enum(["deploy_agent", "agent_access"]);
const decision = z.enum(["approved", "rejected"]);

export async function decideRequest(
  requestID: string,
  type: z.infer<typeof requestType>,
  status: z.infer<typeof decision>,
) {
  return finish(
    apiPost(
      requestType.parse(type) === "deploy_agent"
        ? "/agent-creation-request-result-submit"
        : "/agent-access-request-submit",
      { requestID: id.parse(requestID), status: decision.parse(status) },
    ),
  );
}

const editSchema = z.object({
  requestID: id,
  agentName: z.string().trim().min(1).max(200),
  policy: z.string().max(MAX_POLICY_BYTES),
  requestInfo: z.string(),
});

export async function editRequest(edit: z.infer<typeof editSchema>) {
  return finish(apiPost("/agents-creation-requests-edit", editSchema.parse(edit)));
}
