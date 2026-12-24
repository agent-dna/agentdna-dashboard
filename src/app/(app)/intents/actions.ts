"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { getIntentList, intentFilters } from "@/lib/api/intents";

const inputSchema = z.object({
  page: z.number().int().min(1),
  filter: z.enum(intentFilters),
});

/**
 * Loads another page for "Show more". Anyone can call this, so it checks its input; access is
 * decided by the API, which only returns what the caller's session may see.
 */
export async function loadIntents(input: z.infer<typeof inputSchema>) {
  const result = await getIntentList(inputSchema.parse(input));
  if (!result.ok && result.error === "unauthorized") redirect("/login");
  return result;
}
