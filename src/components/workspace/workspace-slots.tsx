import { SidebarLink } from "@/components/layout/sidebar-link";
import { Icon } from "@/components/ui/icon";
import { getAccount } from "@/lib/api/account";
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

/** Only admins see other people. Everyone else has their own page, under Profile in the account menu. */
export async function UsersLink() {
  const account = await getAccount();
  if (!account.ok || !account.data.is_admin) return null;
  return (
    <SidebarLink href="/users" className="nav" title="Users">
      <Icon name="users" />
      Users
    </SidebarLink>
  );
}

export async function Account() {
  const workspace = await getWorkspace();
  return workspace.ok ? <AccountMenu user={workspace.data.user} /> : null;
}
