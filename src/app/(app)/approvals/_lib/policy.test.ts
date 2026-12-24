import { describe, expect, it } from "vitest";

import {
  countRestrictions,
  countSections,
  descriptionOf,
  diffLines,
  findMention,
  parsePolicy,
  summarizeDiff,
} from "./policy";

const policy = `---
name: travel
description: >
  Books trips
  for staff.
---

# Travel

Finds **cheap** trips
in Jira.

## Allowed

- Search flights
  and trains
- Send mail from Gmail

## Restricted

1. No first class
2. No cash

### Notes

- Still forbidden

## Contact

- Not a rule`;

describe("policy", () => {
  it("reads the header, with a description over several lines", () => {
    expect(parsePolicy(policy).fields).toEqual([
      { name: "name", value: "travel" },
      { name: "description", value: "Books trips for staff." },
    ]);
    expect(descriptionOf(policy)).toBe("Books trips for staff.");
    expect(descriptionOf("# No header")).toBe("");
  });

  it("joins wrapped lines and tells list kinds apart", () => {
    const { blocks } = parsePolicy(policy);
    expect(blocks[1]).toEqual({ kind: "paragraph", text: "Finds **cheap** trips in Jira." });
    expect(blocks[3]).toEqual({
      kind: "list",
      ordered: false,
      items: ["Search flights and trains", "Send mail from Gmail"],
    });
    expect(blocks[5]).toMatchObject({ ordered: true });
  });

  it("keeps an unclosed code block", () => {
    expect(parsePolicy("```\n# not a heading").blocks).toEqual([
      { kind: "code", text: "# not a heading" },
    ]);
  });

  it("counts rules under a forbidding heading and its subheadings only", () => {
    expect(countRestrictions(policy)).toBe(3);
    expect(countSections(policy)).toBe(3);
  });

  it("finds where an app is named, as a whole word", () => {
    expect(findMention(parsePolicy(policy), "Gmail")).toBe("b3-1");
    expect(findMention(parsePolicy(policy), "Jira")).toBe("b1");
    expect(findMention(parsePolicy(policy), "Gma")).toBeUndefined();
  });

  it("compares two versions line by line", () => {
    const lines = diffLines("a\nb\nc", "a\nx\ny\nc");
    expect(lines.map(({ kind, text }) => `${kind} ${text}`)).toEqual([
      "same a",
      "removed b",
      "added x",
      "added y",
      "same c",
    ]);
    expect(summarizeDiff(lines)).toBe("2 lines added, 1 removed");
    expect(summarizeDiff(diffLines("a\na", "a\na\na"))).toBe("1 line added");
    expect(summarizeDiff(diffLines("a", "a"))).toBe("No changes");
  });
});
