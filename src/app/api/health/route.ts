import { connection } from "next/server";

/**
 * Liveness/readiness probe for load balancers, Kubernetes and Docker HEALTHCHECK.
 * `connection()` opts out of prerendering so every request is answered live.
 */
export async function GET() {
  await connection();

  return Response.json(
    { status: "ok", uptime: process.uptime(), timestamp: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
