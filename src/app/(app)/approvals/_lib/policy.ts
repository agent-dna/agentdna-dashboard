import { formatCount } from "@/lib/format";

/** Policies are Markdown: a `---` header with name and description, then sections. */

export type Block =
  | { kind: "heading"; level: number; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "list"; ordered: boolean; items: string[] }
  | { kind: "code"; text: string }
  | { kind: "rule" };

export type Policy = {
  /** The `key: value` lines of the header. */
  fields: { name: string; value: string }[];
  blocks: Block[];
};

const HEADING = /^(#{1,4})\s+(.*)$/;
const BULLET = /^\s*[-*]\s+(.*)$/;
const NUMBERED = /^\s*\d+\.\s+(.*)$/;

/** Headings such as "Restricted" or "Must not": the list under them says what is forbidden. */
const FORBIDS = /restrict|must not|never|not allowed|forbidden|prohibit/i;
export const isRestriction = (heading: string) => FORBIDS.test(heading);

function splitHeader(text: string) {
  const lines = text.replaceAll("\r", "").split("\n");
  const end =
    lines[0]?.trim() === "---"
      ? lines.findIndex((line, index) => index > 0 && line.trim() === "---")
      : -1;
  if (end < 0) return { fields: [], body: lines };

  const fields: Policy["fields"] = [];
  for (const line of lines.slice(1, end)) {
    const [, name, value] = /^([\w-]+):\s*(.*)$/.exec(line) ?? [];
    const last = fields.at(-1);
    // `>` and `|` start a value that goes on over the next lines.
    if (name !== undefined && value !== undefined)
      fields.push({ name, value: value.replace(/^[>|]-?$/, "") });
    else if (last && line.trim()) last.value = `${last.value} ${line.trim()}`.trim();
  }
  return { fields, body: lines.slice(end + 1) };
}

/** Reads the parts of Markdown that policies use. */
export function parsePolicy(text: string): Policy {
  const { fields, body } = splitHeader(text);
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let list: Extract<Block, { kind: "list" }> | null = null;
  let code: string[] | null = null;

  const flush = () => {
    if (paragraph.length) blocks.push({ kind: "paragraph", text: paragraph.join(" ") });
    if (list) blocks.push(list);
    paragraph = [];
    list = null;
  };

  for (const line of body) {
    if (line.startsWith("```")) {
      if (code) {
        blocks.push({ kind: "code", text: code.join("\n") });
        code = null;
      } else {
        flush();
        code = [];
      }
      continue;
    }
    if (code) {
      code.push(line);
      continue;
    }

    const [, marks, heading] = HEADING.exec(line) ?? [];
    const bullet = BULLET.exec(line)?.[1];
    const item = bullet ?? NUMBERED.exec(line)?.[1];
    if (marks !== undefined && heading !== undefined) {
      flush();
      blocks.push({ kind: "heading", level: marks.length, text: heading.trim() });
    } else if (item !== undefined) {
      const ordered = bullet === undefined;
      if (paragraph.length || (list && list.ordered !== ordered)) flush();
      list ??= { kind: "list", ordered, items: [] };
      list.items.push(item);
    } else if (!line.trim()) {
      flush();
    } else if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      flush();
      blocks.push({ kind: "rule" });
    } else if (list && /^\s/.test(line)) {
      // An indented line continues the item above it.
      list.items.push(`${list.items.pop() ?? ""} ${line.trim()}`);
    } else {
      if (list) flush();
      paragraph.push(line.trim());
    }
  }
  if (code) blocks.push({ kind: "code", text: code.join("\n") });
  flush();
  return { fields, blocks };
}

export const descriptionOf = (text: string) =>
  splitHeader(text).fields.find((field) => field.name === "description")?.value ?? "";

/** How many rules stand under headings that forbid something. */
export function countRestrictions(text: string) {
  let level = 0;
  let count = 0;
  for (const line of text.split("\n")) {
    const [, marks, heading] = HEADING.exec(line) ?? [];
    if (marks !== undefined && heading !== undefined) {
      if (isRestriction(heading)) level = marks.length;
      else if (marks.length <= level) level = 0;
    } else if (level && /^\s*([-*]|\d+\.)\s+\S/.test(line)) count++;
  }
  return count;
}

export const countSections = (text: string) =>
  text.split("\n").filter((line) => /^##\s/.test(line)).length;

const wholeWord = (word: string) =>
  new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`);

export const mentions = (text: string, word: string) => wholeWord(word).test(text);

/** Block and list-item keys of `PolicyDocument`, so a mention can be scrolled to. */
export const blockKey = (block: number, item?: number) =>
  item === undefined ? `b${block}` : `b${block}-${item}`;
export const fieldKey = (field: number) => `f${field}`;

/** Key of the first header field, paragraph or list item that names `word`. */
export function findMention({ fields, blocks }: Policy, word: string): string | undefined {
  const field = fields.findIndex(({ value }) => mentions(value, word));
  if (field >= 0) return fieldKey(field);
  for (const [index, block] of blocks.entries()) {
    if (block.kind === "paragraph" && mentions(block.text, word)) return blockKey(index);
    if (block.kind === "list") {
      const item = block.items.findIndex((text) => mentions(text, word));
      if (item >= 0) return blockKey(index, item);
    }
  }
  return undefined;
}

export type DiffLine = { kind: "same" | "added" | "removed"; text: string };

/** Line by line: what was removed from `before` and what was added in `after`. */
export function diffLines(before: string, after: string): DiffLine[] {
  const old = before.split("\n");
  const next = after.split("\n");
  // Lines shared at the start and end are the same: only the part between them needs comparing.
  let start = 0;
  while (start < Math.min(old.length, next.length) && old[start] === next[start]) start++;
  let end = 0;
  while (end < Math.min(old.length, next.length) - start && old.at(-1 - end) === next.at(-1 - end))
    end++;
  const a = old.slice(start, old.length - end);
  const b = next.slice(start, next.length - end);
  const same = (text: string): DiffLine => ({ kind: "same", text });

  // common[i][j]: the most lines that a[i…] and b[j…] have in common.
  const common = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  const at = (i: number, j: number) => common[i]?.[j] ?? 0;
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      common[i]![j] = a[i] === b[j] ? at(i + 1, j + 1) + 1 : Math.max(at(i + 1, j), at(i, j + 1));

  const lines = old.slice(0, start).map(same);
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    const removed = a[i];
    const added = b[j];
    if (removed !== undefined && removed === added) {
      lines.push(same(removed));
      i++;
      j++;
    } else if (removed !== undefined && (added === undefined || at(i + 1, j) >= at(i, j + 1))) {
      lines.push({ kind: "removed", text: removed });
      i++;
    } else if (added !== undefined) {
      lines.push({ kind: "added", text: added });
      j++;
    }
  }
  return [...lines, ...old.slice(old.length - end).map(same)];
}

/** "2 lines added, 1 removed", or "No changes". Empty lines don't count. */
export function summarizeDiff(lines: readonly DiffLine[]) {
  const count = (kind: DiffLine["kind"]) =>
    lines.filter((line) => line.kind === kind && line.text.trim()).length;
  const added = count("added");
  const removed = count("removed");
  if (!added && !removed) return "No changes";
  return [
    added ? `${formatCount(added, "line")} added` : "",
    removed ? `${added ? removed : formatCount(removed, "line")} removed` : "",
  ]
    .filter(Boolean)
    .join(", ");
}
