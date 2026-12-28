import Link from "next/link";
import type { ReactNode } from "react";

import { AssetIcon } from "@/components/ui/asset-icon";
import { shortenId } from "@/lib/format";
import { type IntentBack, intentsBack } from "./intent-back";

export type IntentBarProps = {
  id?: string;
  /** The page it was opened from. */
  back?: IntentBack;
  /** Pills after the breadcrumb. */
  status?: ReactNode;
  /** Buttons on the right. */
  actions?: ReactNode;
};

/** Top of the intent page: breadcrumb, status and actions. */
export function IntentBar({ id, back = intentsBack, status, actions }: IntentBarProps) {
  return (
    <header className="in-dh">
      <h1 className="sr-only">Intent {id}</h1>
      <Link className="bc" href={back.href}>
        <AssetIcon name="left" size={14} />
        <span className="i-a">{back.label}</span>
        {id ? (
          <>
            <span className="sl">/</span>
            <span className="id" title={id}>
              {shortenId(id)}
            </span>
          </>
        ) : null}
      </Link>
      <div className="stt">{status}</div>
      <div className="acts">{actions}</div>
    </header>
  );
}
