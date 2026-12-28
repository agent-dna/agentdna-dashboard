import type { ReactNode } from "react";

import { Icon, type IconName } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

export type ProfileHeaderProps = {
  /** An icon, or one letter for a person. */
  tile: { icon: IconName } | { letter: string };
  name: string;
  /** Tags after the name, e.g. a status badge. */
  badges?: ReactNode;
  subtitle?: ReactNode;
  /** Buttons on the right. */
  actions?: ReactNode;
  /** Tints the card. */
  tone?: "pending" | "approved" | "rejected";
  summary: string;
  /** `<ProfileFact>`s. */
  children: ReactNode;
};

/** Top of a detail page: who or what it is, a one-line summary, and a row of facts. */
export function ProfileHeader({
  tile,
  name,
  badges,
  subtitle,
  actions,
  tone,
  summary,
  children,
}: ProfileHeaderProps) {
  const isLetter = "letter" in tile;
  return (
    <section className="prf-top grid-cols-1">
      <div className="prf-id">
        <span className={cn("tile lg", isLetter && "ltr")}>
          {isLetter ? tile.letter : <Icon name={tile.icon} />}
        </span>
        <div className="who">
          <div className="nm">
            <h2>{name}</h2>
            {badges}
          </div>
          <p>{subtitle}</p>
        </div>
        {actions ? <div className="acts">{actions}</div> : null}
      </div>
      <div className={cn("prf-card", tone)}>
        <p title={summary}>
          <Icon name="lines" />
          <b>Summary</b>
          <span>{summary}</span>
        </p>
        <dl>{children}</dl>
      </div>
    </section>
  );
}

export type ProfileFactProps = {
  icon: IconName;
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  tip?: string;
};

export function ProfileFact({ icon, label, value, detail, tip }: ProfileFactProps) {
  return (
    <div title={tip}>
      <dt>
        <Icon name={icon} />
        {label}
      </dt>
      <dd>{value}</dd>
      {detail ? <em>{detail}</em> : null}
    </div>
  );
}
