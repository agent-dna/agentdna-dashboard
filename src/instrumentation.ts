const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

/** Passwords and sessions go to the API, so they only travel unencrypted within the same machine. */
function isSafe(url = "") {
  if (!URL.canParse(url)) return false;
  const { protocol, hostname } = new URL(url);
  return protocol === "https:" || (protocol === "http:" && LOCAL_HOSTS.includes(hostname));
}

/**
 * Runs once when a server starts, and never in `next build`, which doesn't know the API yet. `env.ts` falls back
 * to the dev API, so a production server that isn't told which one to use must not work: when this throws, Next
 * answers every request, the health check included, with status 500.
 */
export function register() {
  if (process.env.NODE_ENV !== "production") return;
  if (!isSafe(process.env.AGENTDNA_API_URL))
    throw new Error(
      "Set AGENTDNA_API_URL to the dashboard API's address. It must be https, unless the API is on this machine.",
    );
}
