import { describe, expect, it } from "vitest";

import { mergeOrder } from "./merge-order";

describe("mergeOrder", () => {
  it("uses the preferred order and ignores unknown or repeated items", () => {
    expect(mergeOrder(["a", "b", "c"], ["c", "x", "a", "c", "b"])).toEqual(["c", "a", "b"]);
    expect(mergeOrder(["a", "b", "c"], [])).toEqual(["a", "b", "c"]);
  });

  it("places missing items after the one they normally follow", () => {
    expect(mergeOrder(["a", "b", "c"], ["c", "a"])).toEqual(["c", "a", "b"]);
    expect(mergeOrder(["a", "b", "c"], ["c", "b"])).toEqual(["a", "c", "b"]);
  });
});
