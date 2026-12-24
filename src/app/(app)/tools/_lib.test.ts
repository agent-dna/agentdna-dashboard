import { expect, it } from "vitest";

import { checkShares, toToolAgents, totalOf } from "./_lib";

it("never shows 0% for something that happened", () => {
  expect(checkShares({ grade: 999, cbac: 1, safe: 0, other: 0 })).toEqual([
    "100%",
    "<1%",
    "0%",
    "0%",
  ]);
});

it("counts errors that aren't from a check too", () => {
  expect(totalOf({ grade: 1, cbac: 2, safe: 3, other: 4 })).toBe(10);
});

it("joins callers with scores and ignores all-zero scores", () => {
  const score = { intentScore: 0, policyScore: 0, hallucinationScore: 0, trust: 0 };
  expect(
    toToolAgents(
      [
        { id: "x", name: "X", calls: 3 },
        { id: "y", name: "Y", calls: 1 },
      ],
      [
        { agentDID: "x", agentName: "X", ...score, trust: 0.8 },
        { agentDID: "z", agentName: "", ...score },
      ],
    ),
  ).toEqual([
    {
      id: "x",
      name: "X",
      calls: 3,
      scores: { trust: 0.8, intent: 0, policy: 0, hallucination: 0 },
    },
    { id: "z", name: "z", calls: 0, scores: null },
    { id: "y", name: "Y", calls: 1, scores: null },
  ]);
});
