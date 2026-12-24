"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { search, type SearchResult } from "@/lib/api/search";
import { endSession } from "@/lib/api/session";
import { SESSION_COOKIE } from "@/lib/api/session-cookie";

const querySchema = z.string().max(200);

/** Search results for the ⌘K palette, or `null` when the search failed. */
export async function searchWorkspace(query: string): Promise<SearchResult[] | null> {
  // A Server Function is a public endpoint: Proxy does not cover it on every route.
  if (!(await cookies()).has(SESSION_COOKIE)) redirect("/login");
  const parsed = querySchema.safeParse(query);
  if (!parsed.success) return [];
  const result = await search(parsed.data);
  if (!result.ok && result.error === "unauthorized") redirect("/login");
  return result.ok ? result.data : null;
}

/** Signs out of the API and forgets the session in this browser. */
export async function signOut() {
  await endSession();
  redirect("/login");
}
