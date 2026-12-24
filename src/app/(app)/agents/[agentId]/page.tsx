import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { LoadError } from "@/components/layout/load-error";
import { Main } from "@/components/layout/main";
import { getAgentDetail } from "@/lib/api/agents";
import { shortenId } from "@/lib/format";
import { agentRangeSearchSchema } from "@/lib/ranges";

import { AgentHeader } from "./_components/agent-header";
import { AgentView } from "./_components/agent-view";

type Props = PageProps<"/agents/[agentId]">;

export const metadata: Metadata = { title: "Agent" };

export default function AgentPage({ params, searchParams }: Props) {
  return (
    <Main variant="ag">
      <Suspense fallback={<header className="header ag-dh" />}>
        <AgentDetails params={params} searchParams={searchParams} />
      </Suspense>
    </Main>
  );
}

async function AgentDetails({ params, searchParams }: Props) {
  const id = decodeId((await params).agentId);
  const { range } = agentRangeSearchSchema.parse(await searchParams);
  const result = await getAgentDetail(id, range);
  if (!result.ok && result.error === "unauthorized") redirect("/login");
  if (!result.ok && result.error === "not_found") notFound();

  return (
    <>
      <AgentHeader
        id={id}
        name={result.ok ? result.data.agent.name : shortenId(id)}
        range={range}
        place={result.ok ? result.data.place : undefined}
      />
      {result.ok ? (
        <AgentView key={id} detail={result.data} range={range} now={result.receivedAt} />
      ) : (
        <div className="ag-page">
          <LoadError what="this agent" error={result.error} />
        </div>
      )}
    </>
  );
}

/** The id in the URL is the agent's DID. A malformed one matches no agent. */
function decodeId(id: string) {
  try {
    return decodeURIComponent(id);
  } catch {
    return id;
  }
}
