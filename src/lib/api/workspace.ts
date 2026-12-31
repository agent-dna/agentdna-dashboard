import "server-only";

import { cache } from "react";

import { getAccount, ownId } from "@/lib/api/account";
import { getRequests } from "@/lib/api/approvals";
import type { ApiResult } from "@/lib/api/types";
import { initialsOf } from "@/lib/format";

export type Workspace = {
  user: {
    /** What their own page is found by. */
    id: string;
    name: string;
    role: string;
    initials: string;
  };
  /** Requests waiting for a decision: the number next to Approvals. */
  pendingApprovals: number;
};

/**
 * What the sidebar shows on every page: who is signed in and the Approvals count.
 * `cache`: two parts of the sidebar ask for it, and share its requests.
 */
export const getWorkspace = cache(async (): Promise<ApiResult<Workspace>> => {
  const [account, requests] = await Promise.all([getAccount(), getRequests()]);
  if (!account.ok) return account;
  const { is_admin, email } = account.data;
  const name = account.data.name || email;
  return {
    ...account,
    data: {
      user: {
        id: ownId(account.data),
        name,
        role: is_admin ? "Admin" : email,
        initials: initialsOf(name),
      },
      // Not worth an error in the sidebar: the Approvals page shows it.
      pendingApprovals: requests.ok
        ? requests.data.filter(({ status }) => status === "pending").length
        : 0,
    },
  };
});
