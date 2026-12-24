import { AppShell } from "@/components/layout/app-shell";
import { WorkspaceMenu } from "@/components/workspace/sidebar-menus";
import { WorkspaceProviders } from "@/components/workspace/workspace-providers";
import { Account } from "@/components/workspace/workspace-slots";
import { navigation } from "@/config/navigation";
import { siteConfig } from "@/config/site";

/**
 * Every page inside `(app)` gets the sidebar and the overlay host (toasts, dialogs, Escape order).
 * Pages that should not (e.g. sign-in) go outside it.
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <WorkspaceProviders>
      <AppShell
        workspace={<WorkspaceMenu name={siteConfig.name} />}
        account={<Account />}
        sections={navigation}
      >
        {children}
      </AppShell>
    </WorkspaceProviders>
  );
}
