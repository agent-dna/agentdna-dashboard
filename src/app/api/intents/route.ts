import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { creatorOf, mainCodeOf, resultOf } from "@/app/(app)/intents/_lib";
import { errorStatus } from "@/lib/api/client";
import { getIntentList } from "@/lib/api/intents";
import { shortenId } from "@/lib/format";

/** One page of the visitor's intents, in the row format `public/live-data.js` gives the prototype. */
export async function GET(request: NextRequest) {
  const page = z.coerce.number().int().min(1).safeParse(request.nextUrl.searchParams.get("page"));
  if (!page.success) return NextResponse.json({ error: "invalid page" }, { status: 400 });

  const result = await getIntentList({ page: page.data, filter: "all" });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: errorStatus[result.error] });
  }

  const { intentsList, total, pageSize } = result.data;
  return NextResponse.json(
    {
      total,
      pageSize,
      rows: intentsList.map((intent) => {
        const code = mainCodeOf(intent);
        return {
          id: intent.intentID,
          result: resultOf(intent),
          code: code ? String(code.code) : null,
          label: code?.title ?? null,
          severity: code?.level ?? "none",
          apps: intent.apps.map((app) => app.name || shortenId(app.did)),
          agentsCount: intent.agentsCount,
          owner: creatorOf(intent),
          prompt: intent.titleFull,
          interactions: intent.interactionsCount,
          at: intent.lastInteractionAt,
        };
      }),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
