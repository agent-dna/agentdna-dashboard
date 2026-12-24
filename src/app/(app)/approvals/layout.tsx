import { ApprovalChangesProvider } from "./_components/approval-changes";

/** The list and the request pages share the open tab and unsaved edits. */
export default function ApprovalsLayout({ children }: LayoutProps<"/approvals">) {
  return <ApprovalChangesProvider>{children}</ApprovalChangesProvider>;
}
