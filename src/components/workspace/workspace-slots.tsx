import { getWorkspace } from "@/lib/api/workspace";

import { AccountMenu } from "./sidebar-menus";

/*
 * The parts of the sidebar that need data. Each goes inside its own <Suspense>, so the rest of the sidebar
 * never waits. When the data can't load they show less instead of breaking the page.
 */

export async function ApprovalsCount() {
  const workspace = await getWorkspace();
  const count = workspace.ok ? workspace.data.pendingApprovals : 0;
  return count ? <span className="count">{count}</span> : null;
}

export async function Account() {
  const workspace = await getWorkspace();
  return workspace.ok ? <AccountMenu user={workspace.data.user} /> : null;
}
