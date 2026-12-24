import type { ReactNode } from "react";

import { HalfDonut } from "@/components/report/half-donut";
import { ProfileFact } from "@/components/report/profile-header";
import { Icon, type IconName } from "@/components/ui/icon";

/** Colors of the first three parts, then of "Other". The same as the design's `.prf-sp .c0` to `.c3`. */
const colors = ["#4f5bd5", "#2a9d8f", "#e0a43a", "#b3b8c2"];
const OTHER = 3;

export type SplitPart = {
  id: string;
  label: ReactNode;
  value: number;
  /** The share as text, e.g. "33%". */
  share: string;
  tip: string;
};

export type SplitFactProps = {
  icon: IconName;
  label: string;
  /** Up to three parts, plus an optional "Other" as the fourth. */
  parts: readonly SplitPart[];
  /** Shown when there are no parts. */
  none: string;
};

/** A header fact that is a split: the biggest part first, the others under it, and a gauge. */
export function SplitFact({ icon, label, parts, none }: SplitFactProps) {
  if (!parts.length) return <ProfileFact icon={icon} label={label} value={none} />;

  const [first, ...rest] = parts
    .map((part, index) => ({ ...part, index }))
    .sort((a, b) => Number(a.index >= OTHER) - Number(b.index >= OTHER) || b.value - a.value)
    .map(({ id, index, label: name, share, tip }) => (
      <span key={id} title={tip}>
        <s className={`c${index}`} />
        {name}
        <b>{share}</b>
      </span>
    ));

  return (
    // The gauge has no number in the middle here, and fills its box.
    <div className="prf-sp [&_.donut]:scale-[1.0714] [&_text]:hidden">
      <div>
        <dt>
          <Icon name={icon} />
          {label}
        </dt>
        <dd>{first}</dd>
        <em>{rest}</em>
      </div>
      <HalfDonut
        label=""
        slices={parts.map(({ id, value }, index) => ({
          label: id,
          value,
          color: colors[index] ?? "#b3b8c2",
        }))}
      />
    </div>
  );
}
