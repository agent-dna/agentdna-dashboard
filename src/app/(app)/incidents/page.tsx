import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { LoadError } from "@/components/layout/load-error";
import { Main } from "@/components/layout/main";
import { TopBar } from "@/components/layout/top-bar";
import { RangeTabs } from "@/components/report/range-tabs";
import { getIncidentReport } from "@/lib/api/incidents";
import { rangeSearchSchema } from "@/lib/ranges";

import { IncidentsView } from "./_components/incidents-view";

export const metadata: Metadata = { title: "Incidents" };

export default function IncidentsPage({ searchParams }: PageProps<"/incidents">) {
  return (
    <Main variant="ag" className="icd-main">
      <Suspense fallback={<TopBar title="Incidents" />}>
        <Incidents searchParams={searchParams} />
      </Suspense>
    </Main>
  );
}

async function Incidents({ searchParams }: Pick<PageProps<"/incidents">, "searchParams">) {
  const { range } = rangeSearchSchema.parse(await searchParams);
  const result = await getIncidentReport(range);
  if (!result.ok && result.error === "unauthorized") redirect("/login");

  return (
    <>
      <TopBar title="Incidents">
        <RangeTabs page="/incidents" value={range} />
      </TopBar>
      <div className="ag-page fs-page">
        {result.ok ? (
          <IncidentsView key={range} report={result.data} range={range} />
        ) : (
          <LoadError what="incidents" error={result.error} />
        )}
      </div>
    </>
  );
}
