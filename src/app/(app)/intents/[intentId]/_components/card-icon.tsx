import type { ReactNode } from "react";

import type { CardIcon as CardIconName } from "@/lib/intent-page/card";

/** The small icons on the flow's cards (`NI` in the design's `intents.js`). */
const paths: Record<CardIconName, ReactNode> = {
  time: <path d="M9.2 1.8L3.8 9h4l-1 5.2L12.2 7h-4z" />,
  shield: (
    <>
      <path d="M8 1.8l5 2v3.9c0 3.1-2.1 5.3-5 6.5-2.9-1.2-5-3.4-5-6.5V3.8z" />
      <path d="M5.8 8l1.6 1.6 2.9-3" />
    </>
  ),
  incident: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M5.9 5.9l4.2 4.2M10.1 5.9l-4.2 4.2" />
    </>
  ),
  check: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M5.6 8.1l1.7 1.7 3.1-3.3" />
    </>
  ),
  key: (
    <>
      <circle cx="5.5" cy="10.5" r="2.7" />
      <path d="M7.4 8.6L13 3M11 5l1.6 1.6M9.4 6.6l1.3 1.3" />
    </>
  ),
  record: (
    <>
      <path d="M4 2.5h5.5l3 3V13a.5.5 0 0 1-.5.5H4a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5z" />
      <path d="M6 8.6l1.5 1.5L10.5 7" />
    </>
  ),
  warning: (
    <>
      <path d="M8 2.4l6 10.6H2z" />
      <path d="M8 6.6v2.9M8 11.3v.1" />
    </>
  ),
  person: (
    <>
      <circle cx="8" cy="5.5" r="2.6" />
      <path d="M3 13.5c.6-2.6 2.6-4 5-4s4.4 1.4 5 4" />
    </>
  ),
};

export function CardIcon({ name }: { name: CardIconName }) {
  return (
    <svg className="ni" viewBox="0 0 16 16" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}
