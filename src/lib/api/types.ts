/**
 * The result shape of every data function, API-backed or sample. No `server-only` here, so sample data
 * and Client Components can import the types.
 */

/**
 * `unauthorized`: no valid session. `forbidden`: signed in, but not allowed to see this.
 * `not_found`: it doesn't exist. `no_did`: the account has no DID, so it can't own requests.
 * `no_dates`: this API can't take two dates yet, only presets. `rejected`: a change the API refused; `message` says why. `unavailable`: anything else; details are in
 * the server log.
 */
export type ApiError =
  "unauthorized" | "forbidden" | "not_found" | "no_did" | "no_dates" | "rejected" | "unavailable";

/** `receivedAt` (epoch ms) is the "now" for relative times, so server and browser render the same text. */
export type ApiSuccess<T> = { ok: true; data: T; receivedAt: number };

export type ApiFailure = { ok: false; error: ApiError; message?: string };

export type ApiResult<T> = ApiSuccess<T> | ApiFailure;
