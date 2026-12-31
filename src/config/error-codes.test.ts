import { expect, it } from "vitest";

import { incidentTitle } from "@/lib/intent-page/incident-titles";

import { checkOfCode } from "./error-codes";

/** Every code in the CBAC service's `codes.py`. */
const cbacCodes = [
  3001, 3002, 3003, 3004, 3005, 3006, 3007, 3008, 3009, 3010, 3011, 3012, 3101, 3102, 3103, 3105,
  3204, 3205, 3301, 3302, 3401, 9001,
];

it("knows every CBAC code", () => {
  for (const code of cbacCodes) {
    expect(checkOfCode(code)).toBe("cbac");
    expect(incidentTitle(code)).not.toBe(`Code ${code}`);
  }
});

it("still knows codes of older incidents", () => {
  expect(incidentTitle(3407)).toBe("LLM Deny");
  expect(checkOfCode(9103)).toBe("cbac");
  expect(checkOfCode(4001)).toBeNull();
});
