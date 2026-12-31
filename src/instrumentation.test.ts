// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";

import { register } from "./instrumentation";

afterEach(() => vi.unstubAllEnvs());

function start(mode: "production" | "development", url: string | undefined) {
  vi.stubEnv("NODE_ENV", mode);
  vi.stubEnv("AGENTDNA_API_URL", url);
  return register;
}

it.each([undefined, "", "http://api.example.com/v1", "ftp://localhost", "api.example.com"])(
  "stops a production server whose API is %j",
  (url) => {
    expect(start("production", url)).toThrow("Set AGENTDNA_API_URL");
  },
);

it.each(["https://api.example.com/v1", "http://localhost:9001/v1", "http://127.0.0.1:9001/v1"])(
  "starts a production server with %s",
  (url) => {
    expect(start("production", url)).not.toThrow();
  },
);

it("needs no API address in development", () => {
  expect(start("development", undefined)).not.toThrow();
});
