// @vitest-environment node
import { expect, it } from "vitest";

import { type ApiResult } from "@/lib/api/types";

import { DEMO_NOW } from "./core";
import { sampleResult } from "./result";

it("wraps data in a successful result received at the demo clock", () => {
  const result: ApiResult<number[]> = sampleResult([1, 2], DEMO_NOW.intents);
  expect(result).toEqual({ ok: true, data: [1, 2], receivedAt: DEMO_NOW.intents });
});
