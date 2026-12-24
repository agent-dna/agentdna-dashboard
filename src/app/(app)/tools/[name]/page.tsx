import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { LoadError } from "@/components/layout/load-error";
import { Main } from "@/components/layout/main";
import { TopBar } from "@/components/layout/top-bar";
import { getTool } from "@/lib/api/tools";
import { rangeSearchSchema } from "@/lib/ranges";
import { rangeHref, toolHref } from "@/lib/routes";

import { DetailBar } from "@/components/report/detail-bar";
import { ToolView } from "../_components/tool-view";

export const metadata: Metadata = { title: "Service" };

export default function ToolPage({ params, searchParams }: PageProps<"/tools/[name]">) {
  return (
    <Main variant="ag" className="tl-main">
      <Suspense fallback={<TopBar title="Services" />}>
        <ToolDetails params={params} searchParams={searchParams} />
      </Suspense>
    </Main>
  );
}

async function ToolDetails({ params, searchParams }: PageProps<"/tools/[name]">) {
  const { range } = rangeSearchSchema.parse(await searchParams);
  const id = decodeURIComponent((await params).name);
  const result = await getTool(id, range);
  if (!result.ok) {
    if (result.error === "unauthorized") redirect("/login");
    if (result.error === "not_found") notFound();
    return (
      <>
        <TopBar title="Service" />
        <div className="ag-page fs-page">
          <LoadError what="this service" error={result.error} />
        </div>
      </>
    );
  }

  const { position } = result.data;
  return (
    <>
      <DetailBar
        list={{ label: "Services", href: rangeHref("/tools", range) }}
        title={result.data.tool.name}
        noun="service"
        position={position}
        previous={position.previous === null ? null : toolHref(position.previous, range)}
        next={position.next === null ? null : toolHref(position.next, range)}
        range={range}
        rangeHrefs={{
          "24h": toolHref(id, "24h"),
          "7d": toolHref(id, "7d"),
          "30d": toolHref(id, "30d"),
        }}
      />
      <div className="ag-page fs-page">
        <ToolView detail={result.data} range={range} />
      </div>
    </>
  );
}
