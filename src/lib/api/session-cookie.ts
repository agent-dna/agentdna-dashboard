/**
 * Name of the session cookie: the API's own name, which we keep for our copy of the session.
 * Its own module (no `server-only`) so the Proxy and the Playwright helpers can share it.
 */
export const SESSION_COOKIE = "agentdna_session";
