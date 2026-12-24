import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.PORT ?? 3000);
const MOCK_API_PORT = 9099;
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // Runs against a production build that uses the mock API. Skipped when PLAYWRIGHT_BASE_URL points
  // elsewhere: that server then has to use `e2e/mock-api.mjs` too.
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : [
        {
          command: "node e2e/mock-api.mjs",
          port: MOCK_API_PORT,
          env: { MOCK_API_PORT: String(MOCK_API_PORT) },
          reuseExistingServer: !process.env.CI,
        },
        {
          command: "pnpm build && pnpm start",
          url: baseURL,
          env: { AGENTDNA_API_URL: `http://localhost:${MOCK_API_PORT}` },
          // A server that is already running may use the real API.
          reuseExistingServer: false,
          timeout: 180_000,
        },
      ],
});
