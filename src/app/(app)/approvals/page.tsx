import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { LoadError } from "@/components/layout/load-error";
import { Main } from "@/components/layout/main";
import { TopBar } from "@/components/layout/top-bar";
import { getApprovals } from "@/lib/api/approvals";

import { ApprovalsView } from "./_components/approvals-view";

export const metadata: Metadata = { title: "Approvals" };

export default function ApprovalsPage() {
  return (
    <Main variant="ag" className="apv">
      <TopBar title="Approvals" />
      <div className="ag-page fs-page">
        <Suspense>
          <Approvals />
        </Suspense>
      </div>
    </Main>
  );
}

async function Approvals() {
  const result = await getApprovals();
  if (!result.ok && result.error === "unauthorized") redirect("/login");
  if (!result.ok) return <LoadError what="approvals" error={result.error} />;
  return <ApprovalsView approvals={result.data} now={result.receivedAt} />;
}
