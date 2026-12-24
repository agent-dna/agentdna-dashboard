"use client";

import { useOverlays } from "@/components/overlays/overlay-context";

import { IconButton } from "./button";

/** Small button that copies `value`. `what` names it, e.g. "Email" → "Email copied". */
export function CopyButton({ value, what }: { value: string; what: string }) {
  const { toast } = useOverlays();
  return (
    <IconButton
      icon="copy"
      size="sm"
      variant="ghost"
      label={`Copy ${what}`}
      onClick={() =>
        navigator.clipboard.writeText(value).then(
          () => toast(`${what} copied`),
          () => toast(`Couldn’t copy. Your browser blocked it.`),
        )
      }
    />
  );
}
