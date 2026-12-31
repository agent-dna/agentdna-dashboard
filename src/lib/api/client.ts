import "server-only";

import { connection } from "next/server";
import { z } from "zod";

import { env } from "@/env";
import { getSessionHeader } from "@/lib/api/session";
import type { ApiError, ApiResult } from "@/lib/api/types";

export type { ApiError, ApiResult, ApiSuccess } from "@/lib/api/types";

/** The status our own routes answer with when an API call fails. */
export const errorStatus: Record<ApiError, number> = {
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  no_did: 403,
  no_dates: 501,
  rejected: 400,
  unavailable: 502,
};

const TIMEOUT_MS = 10_000;
/** Some changes go through another service, e.g. creating an agent. */
const CHANGE_TIMEOUT_MS = 30_000;

type Query = Record<string, string | number | undefined>;

/** `isOptional`: the page is complete without it, so a failure is a warning in the log, not an error. */
type SendOptions = { isOptional?: boolean };

/**
 * GET from the dashboard API. Every endpoint answers `{ status, data, message }`;
 * `data` is checked against `schema`, so callers get real types instead of a cast.
 */
export function apiGet<T>(
  path: `/${string}`,
  query: Query,
  schema: z.ZodType<T>,
  options?: SendOptions,
) {
  const url = new URL(env.AGENTDNA_API_URL + path);
  for (const [key, value] of Object.entries(query))
    if (value !== undefined) url.searchParams.set(key, String(value));
  return send(url, { method: "GET" }, schema, options);
}

/** POST to the dashboard API: JSON, or a form when it carries a file. Only checks that it worked. */
export function apiPost(path: `/${string}`, body: Record<string, unknown> | FormData) {
  const isForm = body instanceof FormData;
  return send(
    new URL(env.AGENTDNA_API_URL + path),
    {
      method: "POST",
      body: isForm ? body : JSON.stringify(body),
      headers: isForm ? undefined : { "Content-Type": "application/json" },
    },
    z.unknown(),
  );
}

const refusalSchema = z.object({ status: z.literal(false), message: z.string() });

async function send<T>(
  url: URL,
  init: RequestInit,
  schema: z.ZodType<T>,
  { isOptional = false }: SendOptions = {},
): Promise<ApiResult<T>> {
  // Wait for a real request. Prerendering cancels unfinished fetches, which would be caught below
  // and logged as an API failure.
  await connection();

  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  const session = await getSessionHeader();
  if (session) headers.set("Cookie", session);

  try {
    const response = await fetch(url, {
      ...init,
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(init.method === "GET" ? TIMEOUT_MS : CHANGE_TIMEOUT_MS),
    });
    if (response.status === 401) return { ok: false, error: "unauthorized" };
    if (response.status === 403) return { ok: false, error: "forbidden" };
    if (response.status === 404) return { ok: false, error: "not_found" };
    const body: unknown = await response.json();
    if (response.status === 400 && init.method === "POST") {
      const refusal = refusalSchema.safeParse(body);
      return { ok: false, error: "rejected", message: refusal.data?.message };
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    // The one refusal that comes with a 200: the account has no DID, so nothing can belong to it.
    if (refusalSchema.safeParse(body).data?.message === "no_did")
      return { ok: false, error: "no_did" };
    const parsed = z.object({ status: z.literal(true), data: schema.optional() }).safeParse(body);
    if (!parsed.success) throw new Error(`Unexpected response\n${z.prettifyError(parsed.error)}`);
    // `data` is only absent from a POST's answer, which nobody reads.
    if (init.method === "GET" && parsed.data.data === undefined) throw new Error("No data");
    return { ok: true, data: parsed.data.data as T, receivedAt: Date.now() };
  } catch (error) {
    if (isOptional) console.warn(`${init.method} ${url.pathname} failed: ${String(error)}`);
    else console.error(`${init.method} ${url.pathname} failed:`, error);
    return { ok: false, error: "unavailable" };
  }
}
