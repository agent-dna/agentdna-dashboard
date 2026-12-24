import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { LoadError } from "@/components/layout/load-error";
import { Main } from "@/components/layout/main";
import { getIntentPage } from "@/lib/api/intent-info";

import { IntentBar } from "./_components/intent-bar";
import { IntentView } from "./_components/intent-view";

export const metadata: Metadata = { title: "Intent" };

export default function IntentPage({ params }: PageProps<"/intents/[intentId]">) {
  return (
    <Main variant="in">
      <Suspense fallback={<IntentBar />}>
        <Intent params={params} />
      </Suspense>
    </Main>
  );
}

async function Intent({ params }: Pick<PageProps<"/intents/[intentId]">, "params">) {
  const intentId = decodeURIComponent((await params).intentId);
  const result = await getIntentPage(intentId);

  if (!result.ok) {
    if (result.error === "unauthorized") redirect("/login");
    if (result.error === "not_found") notFound();
    return (
      <>
        <IntentBar id={intentId} />
        <div className="ix">
          <LoadError what="this intent" error={result.error} />
        </div>
      </>
    );
  }

  const flow = result.data;
  if (flow.hops.length === 0) {
    return (
      <>
        <IntentBar id={intentId} />
        <div className="ix-empty">
          <b>Nothing happened yet</b>
          <span>This intent has no interactions so far.</span>
        </div>
      </>
    );
  }
  return <IntentView key={intentId} flow={flow} />;
}
