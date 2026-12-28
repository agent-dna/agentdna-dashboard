import type { Route } from "next";

import type { IntentFlow } from "@/lib/intent-page/flow";
import { type IntentOrigin, intentsHref } from "@/lib/routes";

export type IntentBack = { label: string; href: Route };

export const intentsBack: IntentBack = { label: "Intents", href: intentsHref() };

/** The way back from an intent, named after the page it was opened from. */
export function backTo(origin: IntentOrigin | undefined, flow?: IntentFlow): IntentBack {
  if (!origin) return intentsBack;
  const { href, section, id } = origin;
  // A user's page only lists intents they started. Agents and services are nodes of the flow.
  const name =
    id === undefined
      ? undefined
      : section.href === "/users"
        ? flow?.owner.name
        : flow?.nodes[id]?.name;
  return { label: name || section.label, href };
}
