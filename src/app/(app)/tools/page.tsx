import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { LoadError } from "@/components/layout/load-error";
import { Main } from "@/components/layout/main";
import { TopBar } from "@/components/layout/top-bar";
import { RangeTabs } from "@/components/report/range-tabs";
import { getTools } from "@/lib/api/tools";
import { rangeSearchSchema } from "@/lib/ranges";

import { ToolsView } from "./_components/tools-view";

export const metadata: Metadata = { title: "Services" };

export default function ToolsPage({ searchParams }: PageProps<"/tools">) {
  return (
    <Main variant="ag" className="tl-main">
      <Suspense fallback={<TopBar title="Services" />}>
        <Tools searchParams={searchParams} />
      </Suspense>
    </Main>
  );
}

async function Tools({ searchParams }: Pick<PageProps<"/tools">, "searchParams">) {
  const { range } = rangeSearchSchema.parse(await searchParams);
  const result = await getTools(range);
  if (!result.ok && result.error === "unauthorized") redirect("/login");

  return (
    <>
      <TopBar title="Services">
        <RangeTabs page="/tools" value={range} />
      </TopBar>
      <div className="ag-page fs-page">
        {result.ok ? (
          <ToolsView list={result.data} range={range} />
        ) : (
          <LoadError what="services" error={result.error} />
        )}
      </div>
    </>
  );
}
