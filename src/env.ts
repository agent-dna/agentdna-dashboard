import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

/**
 * Type-safe, validated environment variables.
 *
 * - `server` vars are only available on the server; accessing them on the client throws.
 * - `client` vars must be prefixed with `NEXT_PUBLIC_` and are inlined at build time.
 *
 * Import `env` from here instead of reading `process.env` directly.
 */
export const env = createEnv({
  server: {
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    /**
     * Dashboard API base URL, without a trailing slash. The default is for development and builds: a production
     * server refuses to work without its own (`src/instrumentation.ts`).
     */
    AGENTDNA_API_URL: z.url().default("https://dashboard-dev.agentdna.io/api/dashboard/v1"),
  },
  client: {
    NEXT_PUBLIC_APP_URL: z.url().default("http://localhost:3000"),
  },
  experimental__runtimeEnv: {
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  },
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
  emptyStringAsUndefined: true,
});
