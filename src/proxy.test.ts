// @vitest-environment node
import { getRedirectUrl, unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";

import { SESSION_COOKIE } from "@/lib/api/session-cookie";

import { config, proxy } from "./proxy";

const runsOn = (url: string) => unstable_doesMiddlewareMatch({ config, url });

describe("proxy matcher", () => {
  it.each(["/", "/intents", "/intents/int_123", "/agents", "/agents/a1", "/ask", "/unknown-page"])(
    "runs on %s",
    (url) => {
      expect(runsOn(url)).toBe(true);
    },
  );

  it.each([
    "/login",
    "/signup",
    "/api/health",
    "/api/intents",
    "/assets/logos/stripe.png",
    "/prototype/index.html",
    "/prototype/styles.css",
    "/live-data.js",
    "/live-intent.js",
    "/_next/static/chunks/main.js",
    "/_next/image?url=%2Fassets%2Fa.png&w=64&q=75",
    "/favicon.ico",
    "/robots.txt",
    "/sitemap.xml",
  ])("skips %s", (url) => {
    expect(runsOn(url)).toBe(false);
  });
});

describe("proxy", () => {
  it("sends a request without the session cookie to /login", () => {
    const response = proxy(new NextRequest("http://localhost:3000/intents?range=7d"));
    expect(response.status).toBe(307);
    expect(getRedirectUrl(response)).toBe("http://localhost:3000/login");
  });

  it("lets a request with the session cookie through", () => {
    const request = new NextRequest("http://localhost:3000/", {
      headers: { cookie: `${SESSION_COOKIE}=abc` },
    });
    const response = proxy(request);
    expect(getRedirectUrl(response)).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});
