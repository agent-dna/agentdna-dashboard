import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/** The SVG files in `public/assets/intents/` (the prototype's `assets/intents/`), without `.svg`. */
export const assetIconNames = [
  "agent",
  "alert",
  "alert12-amber",
  "alert12",
  "alert13-dark",
  "app14",
  "app14b",
  "arrow-dark",
  "arrow",
  "ban",
  "bot",
  "bot14",
  "box",
  "cd-red",
  "check-green",
  "check",
  "check13-green",
  "check13",
  "cl",
  "cl13",
  "code",
  "copy",
  "cr-red",
  "cr",
  "cr13",
  "cr14",
  "dashed",
  "dl",
  "edges",
  "filter",
  "fit",
  "globe",
  "globe14",
  "key-grey",
  "key-red",
  "key11",
  "key9",
  "left",
  "left13",
  "list",
  "minus",
  "no",
  "ok",
  "okta14",
  "pause",
  "play",
  "plus",
  "reads",
  "rejected-marker",
  "result-blocked",
  "result-ok",
  "result-warning",
  "search",
  "server",
  "server14",
  "shield14",
  "shieldx-red",
  "shieldx-red11",
  "shieldx-red13",
  "spark",
  "track",
  "user",
  "verified",
  "warning",
  "writes",
] as const;

export type AssetIconName = (typeof assetIconNames)[number];

export type AssetIconProps = Omit<ComponentProps<"img">, "src" | "width" | "height" | "alt"> & {
  name: AssetIconName;
  /** Width and height in px. */
  size: number;
};

/**
 * One of the intent page's drawn icons: the prototype's `img()` in `intents.js`,
 * `<img class="ii" src="/assets/intents/<name>.svg" width height alt="">`. Decorative: the text next to it
 * carries the meaning.
 */
export function AssetIcon({ name, size, className, ...props }: AssetIconProps) {
  return (
    // A fixed-size local SVG with no layout shift to avoid: `next/image` would change the markup.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={cn("ii", className)}
      src={`/assets/intents/${name}.svg`}
      width={size}
      height={size}
      alt=""
      {...props}
    />
  );
}
