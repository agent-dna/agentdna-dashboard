import { Fragment, type ReactNode } from "react";

import { blockKey, type DiffLine, fieldKey, type Policy } from "../_lib/policy";

/** `code` and **bold**. */
function Inline({ text }: { text: string }) {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map((part, index): ReactNode => {
    if (index % 2 === 0) return part;
    return part.startsWith("`") ? (
      <code key={index}>{part.slice(1, -1)}</code>
    ) : (
      <b key={index}>
        <Inline text={part.slice(2, -2)} />
      </b>
    );
  });
}

const headingTags = ["h2", "h3", "h4", "h5"] as const;

/** Receives the element of every heading, paragraph, item and field, to scroll to it. */
export type RegisterPart = (key: string, element: HTMLElement | null) => void;

/** The policy as a readable page. */
export function PolicyDocument({ policy, register }: { policy: Policy; register: RegisterPart }) {
  const refFor = (key: string) => (element: HTMLElement | null) => register(key, element);

  return (
    <article className="apv-doc">
      {policy.fields.length ? (
        <dl className="apv-fm">
          {policy.fields.map(({ name, value }, index) => (
            <Fragment key={index}>
              <dt>{name}</dt>
              <dd ref={refFor(fieldKey(index))}>
                <Inline text={value} />
              </dd>
            </Fragment>
          ))}
        </dl>
      ) : null}
      {policy.blocks.map((block, index) => {
        const key = blockKey(index);
        switch (block.kind) {
          case "heading": {
            const Tag = headingTags[block.level - 1] ?? "h5";
            return (
              <Tag key={key} ref={refFor(key)} className={`k${block.level}`}>
                <Inline text={block.text} />
              </Tag>
            );
          }
          case "paragraph":
            return (
              <p key={key} ref={refFor(key)}>
                <Inline text={block.text} />
              </p>
            );
          case "list": {
            const Tag = block.ordered ? "ol" : "ul";
            return (
              <Tag key={key} className={block.ordered ? "list-decimal" : "list-disc"}>
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex} ref={refFor(blockKey(index, itemIndex))}>
                    <Inline text={item} />
                  </li>
                ))}
              </Tag>
            );
          }
          case "code":
            return <pre key={key}>{block.text}</pre>;
          case "rule":
            return <hr key={key} />;
        }
      })}
    </article>
  );
}

/** Unchanged lines shown around each change. */
const CONTEXT = 2;
const diffLooks = {
  same: { className: undefined, sign: "" },
  added: { className: "add", sign: "+" },
  removed: { className: "del", sign: "−" },
} as const;

/** The changed lines with a little text around them. */
export function PolicyDiff({ lines }: { lines: readonly DiffLine[] }) {
  const isNearChange = (index: number) =>
    lines
      .slice(Math.max(0, index - CONTEXT), index + CONTEXT + 1)
      .some((line) => line.kind !== "same");

  return (
    <div className="apv-diff">
      {lines.map((line, index) => {
        if (!isNearChange(index))
          return index === 0 || isNearChange(index - 1) ? <p key={index}>⋯</p> : null;
        const { className, sign } = diffLooks[line.kind];
        return (
          <div key={index} className={className}>
            <i>{sign}</i>
            <span>{line.text || " "}</span>
          </div>
        );
      })}
    </div>
  );
}
