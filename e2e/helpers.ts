import { type BrowserContext, test } from "@playwright/test";

import { SESSION_COOKIE } from "../src/lib/api/session-cookie";

/**
 * Signs the browser context in. The mock API (`mock-api.mjs`) takes any session: "member" is a person
 * without admin rights, everything else an admin.
 */
export async function signIn(context: BrowserContext, session: "admin" | "member" = "admin") {
  const baseURL = test.info().project.use.baseURL ?? "http://localhost:3000";
  await context.addCookies([{ name: SESSION_COOKIE, value: session, url: baseURL }]);
}
