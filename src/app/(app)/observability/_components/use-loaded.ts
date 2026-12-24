"use client";

import { useEffect, useState } from "react";

import type { ApiResult } from "@/lib/api/types";

export type Loadable<T> =
  | { state: "idle"; data: null }
  | { state: "loading"; data: null }
  | { state: "done"; data: T }
  | { state: "failed"; data: null; isForbidden: boolean };

/** Runs `load` whenever `query` changes. `null`: there is nothing to ask for. A late answer is dropped. */
export function useLoaded<Q, T>(
  query: Q | null,
  load: (query: Q) => Promise<ApiResult<T>>,
): Loadable<T> {
  const key = query && JSON.stringify(query);
  const [answer, setAnswer] = useState<{ key: string; result: ApiResult<T> } | null>(null);

  useEffect(() => {
    if (!key) return;
    let isCurrent = true;
    load(JSON.parse(key) as Q).then(
      (result) => isCurrent && setAnswer({ key, result }),
      () => isCurrent && setAnswer({ key, result: { ok: false, error: "unavailable" } }),
    );
    return () => {
      isCurrent = false;
    };
  }, [key, load]);

  if (!key) return { state: "idle", data: null };
  if (answer?.key !== key) return { state: "loading", data: null };
  const { result } = answer;
  return result.ok
    ? { state: "done", data: result.data }
    : { state: "failed", data: null, isForbidden: result.error === "forbidden" };
}
