import { type NextRequest, NextResponse } from "next/server";

import { errorStatus } from "@/lib/api/client";
import { getIntentInfo } from "@/lib/api/intent-info";
import { toIntentPage } from "@/lib/intent-page/model";

/** One intent, in the format `public/live-intent.js` gives the prototype's intent page. */
export async function GET(request: NextRequest) {
  const intentID = request.nextUrl.searchParams.get("intentID");
  if (!intentID) return NextResponse.json({ error: "intentID is required" }, { status: 400 });

  const result = await getIntentInfo(intentID);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: errorStatus[result.error] });
  }
  return NextResponse.json(toIntentPage(result.data), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
