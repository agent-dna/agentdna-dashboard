import type { NextConfig } from "next";

// Validate environment variables at build time (fails fast on misconfiguration).
import "./src/env";

/**
 * Security headers applied to every response.
 *
 * The CSP here deliberately omits `script-src`/`style-src`: a strict, nonce-based CSP
 * forces every page to render dynamically, which defeats Cache Components' static shell.
 * See node_modules/next/dist/docs/app/guides/content-security-policy.md if you need one.
 */
const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'",
  },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
];

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  typedRoutes: true,
  cacheComponents: true,
  partialPrefetching: true,
  // Policy files can be 10 MB, and the rest of the request needs some room on top.
  // Requests also pass through `src/proxy.ts`, which cuts off larger bodies without an error.
  experimental: { serverActions: { bodySizeLimit: "12mb" }, proxyClientMaxBodySize: "12mb" },
  images: {
    formats: ["image/avif", "image/webp"],
    // Add allowed external image hosts here, e.g.
    // remotePatterns: [new URL("https://cdn.example.com/**")],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // The earlier HTML prototype, with its live intents, stays reachable at `/prototype-live`. Its files use
  // relative paths, so they are also mapped to the root. `/prototype/index.html` shows its sample data.
  async rewrites() {
    return {
      beforeFiles: [{ source: "/prototype-live", destination: "/prototype/index.html" }],
      afterFiles: [
        {
          source: "/:file(styles|home-lite|ask|agents|intents).css",
          destination: "/prototype/:file.css",
        },
        {
          source: "/:file(data|app|ask|agents|intents-data|intents).js",
          destination: "/prototype/:file.js",
        },
        { source: "/assets/:path*", destination: "/prototype/assets/:path*" },
      ],
      fallback: [],
    };
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
