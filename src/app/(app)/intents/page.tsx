import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";

import { Main } from "@/components/layout/main";
import { PageContent } from "@/components/layout/page-content";
import { TopBar } from "@/components/layout/top-bar";
import { Button } from "@/components/ix/button";
import { Card, EmptyState } from "@/components/ix/card";
import { Icon } from "@/components/ui/icon";
import { getIntentList, intentFilters } from "@/lib/api/intents";

import { IntentsView } from "./_components/intents-view";
import { RetryButton } from "./_components/retry-button";

export const metadata: Metadata = { title: "Intents" };

// An unknown filter in the URL falls back to all intents.
const searchSchema = z.object({ filter: z.enum(intentFilters).catch("all") });

export default function IntentsPage({ searchParams }: PageProps<"/intents">) {
  return (
    <Suspense fallback={<IntentsLoading />}>
      <Intents searchParams={searchParams} />
    </Suspense>
  );
}

async function Intents({ searchParams }: Pick<PageProps<"/intents">, "searchParams">) {
  const { filter } = searchSchema.parse(await searchParams);
  const result = await getIntentList({ page: 1, filter });

  if (result.ok) {
    // The key starts each filter, and each reload of the list, from its first page.
    return (
      <IntentsView
        key={`${filter}-${result.receivedAt}`}
        list={result.data}
        filter={filter}
        loadedAt={result.receivedAt}
      />
    );
  }

  if (result.error === "unauthorized") redirect("/login");

  return (
    <Main variant="in">
      <IntentsTopBar />
      <PageContent>
        <div className="ix-tabs" />
        <Card>
          {result.error === "forbidden" ? (
            <EmptyState
              title="Your account can’t see intents"
              description="It needs an API key or admin rights."
            />
          ) : (
            <EmptyState
              title="Couldn’t load intents"
              description="The dashboard API didn’t respond as expected."
            >
              <RetryButton />
            </EmptyState>
          )}
        </Card>
      </PageContent>
    </Main>
  );
}

/** Same outline as the loaded page, so nothing jumps when the rows arrive. */
function IntentsLoading() {
  return (
    <Main variant="in">
      <IntentsTopBar />
      <PageContent>
        <div className="ix-tabs" />
        <Card role="status" aria-label="Loading intents">
          <div className="ix-ch" />
          <div className="nx-bar" />
          <div className="ix-tbl">
            <div className="ix-hr" />
            {Array.from({ length: 10 }, (_, index) => (
              <div key={index} className="ix-r" style={{ cursor: "default" }} />
            ))}
          </div>
          <div className="ix-foot" />
        </Card>
      </PageContent>
    </Main>
  );
}

function IntentsTopBar() {
  return (
    <TopBar title="Intents" className="in-h">
      <Button disabled>
        <Icon family="ix-i" name="download" />
        Export CSV
      </Button>
    </TopBar>
  );
}
