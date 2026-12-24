import { expect, it } from "vitest";

import { toCsv } from "./csv";

it("escapes quotes and defuses formulas, but leaves numbers alone", () => {
  expect(toCsv([["a,b", 'say "hi"', "=1+1", -5]])).toBe('"a,b","say ""hi""","\'=1+1","-5"');
});
