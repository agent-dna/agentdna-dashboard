import type { SidebarSection } from "@/components/layout/sidebar";
import { ApprovalsCount, UsersLink } from "@/components/workspace/workspace-slots";
import { SearchButton } from "@/components/workspace/sidebar-menus";
import { agentsHref, homeHref, intentsHref } from "@/lib/routes";

/** Sidebar contents. */
export const navigation: readonly SidebarSection[] = [
  {
    items: [{ label: "Search", render: <SearchButton /> }],
  },
  {
    label: "Workspace",
    items: [
      { label: "Home", icon: "home", href: homeHref() },
      { label: "Intents", icon: "list", href: "/intents" },
      { label: "Incidents", icon: "alert", href: "/incidents" },
      { label: "Agents", icon: "agent", href: agentsHref() },
      { label: "Services", icon: "tool", href: "/tools" },
      { label: "Observability", icon: "activity", href: "/observability" },
      { label: "Apps", icon: "app", href: "/apps" },
      { label: "Approvals", icon: "approve", href: "/approvals", count: <ApprovalsCount /> },
      { label: "Users", render: <UsersLink />, isOptional: true },
    ],
  },
  {
    label: "Saved views",
    items: [
      { label: "Intents with incidents", dot: "#D62000", href: intentsHref({ filter: "threats" }) },
      { label: "Agents with incidents", dot: "#D6A000", href: agentsHref({ inc: true }) },
    ],
  },
];
