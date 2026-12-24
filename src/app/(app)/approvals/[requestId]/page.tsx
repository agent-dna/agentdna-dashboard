import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { LoadError } from "@/components/layout/load-error";
import { Main } from "@/components/layout/main";
import { TopBar } from "@/components/layout/top-bar";
import { getApproval } from "@/lib/api/approvals";

import { RequestView } from "../_components/request-view";

export const metadata: Metadata = { title: "Approval request" };

export default function ApprovalRequestPage({ params }: PageProps<"/approvals/[requestId]">) {
  return (
    <Main variant="ag" className="apv">
      <Suspense fallback={<TopBar title="Approvals" />}>
        <Request params={params} />
      </Suspense>
    </Main>
  );
}

async function Request({ params }: Pick<PageProps<"/approvals/[requestId]">, "params">) {
  const { requestId } = await params;
  const result = await getApproval(requestId);
  if (result.ok) {
    return <RequestView key={requestId} detail={result.data} now={result.receivedAt} />;
  }
  if (result.error === "not_found") notFound();
  if (result.error === "unauthorized") redirect("/login");
  return (
    <>
      <TopBar title="Approvals" />
      <div className="ag-page fs-page">
        <LoadError what="this request" error={result.error} />
      </div>
    </>
  );
}
