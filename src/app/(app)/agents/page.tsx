import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AgentRangeTabs } from "@/components/agents/agent-range-tabs";
import { LoadError } from "@/components/layout/load-error";
import { Main } from "@/components/layout/main";
import { TopBar } from "@/components/layout/top-bar";
import { getAgents } from "@/lib/api/agents";
import { rangeSearchSchema } from "@/lib/ranges";

import { AgentsTable } from "./_components/agents-table";
import { FleetReport } from "./_components/fleet-report";

export const metadata: Metadata = { title: "Agents" };

export default function AgentsPage({ searchParams }: PageProps<"/agents">) {
  return (
    <Main variant="ag">
      <Suspense fallback={<TopBar title="Agents" />}>
        <Agents searchParams={searchParams} />
      </Suspense>
    </Main>
  );
}

async function Agents({ searchParams }: Pick<PageProps<"/agents">, "searchParams">) {
  const search = await searchParams;
  const { range } = rangeSearchSchema.parse(search);
  // `?inc=1`: the sidebar's "Agents with incidents".
  const inc = search.inc === "1";
  const result = await getAgents(range);
  if (!result.ok && result.error === "unauthorized") redirect("/login");

  return (
    <>
      <TopBar title="Agents">
        <AgentRangeTabs value={range} query={{ inc }} />
      </TopBar>
      <div className="ag-page fs-page">
        {result.ok ? (
          <>
            <FleetReport data={result.data} range={range} />
            <AgentsTable
              key={String(inc)}
              onlyWithIncidents={inc}
              agents={result.data.agents}
              range={range}
              canManage={result.data.canManage}
            />
          </>
        ) : (
          <LoadError what="agents" error={result.error} />
        )}
      </div>
    </>
  );
}
