import type { ApiSuccess } from "@/lib/api/types";

/**
 * Wraps sample data in the API's result shape, so a sample getter has the signature its API function
 * will have. `now` is the screen's demo clock (`DEMO_NOW`), used for relative times.
 */
export function sampleResult<T>(data: T, now: number): ApiSuccess<T> {
  return { ok: true, data, receivedAt: now };
}

/** The clock the exported sample data was made at (10 Dec 2026, 09:42 UTC). */
export const SAMPLE_NOW = Date.UTC(2026, 11, 10, 9, 42);
