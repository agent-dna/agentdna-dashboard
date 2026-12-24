"use client";

import { unstable_rethrow } from "next/navigation";
import { type ReactNode, useTransition } from "react";

import type { ChangeResult } from "@/lib/api/actions";

import { useOverlays } from "./overlay-context";

/**
 * Runs one of the changes in `lib/api/actions.ts` and says how it went. The page reloads its data by itself.
 * `undo` is offered after it is saved, and is itself a change.
 */
export function useSave() {
  const { toast } = useOverlays();
  const [isSaving, startTransition] = useTransition();

  const run = (
    change: () => Promise<ChangeResult>,
    done: ReactNode,
    undo?: () => Promise<ChangeResult>,
  ) =>
    startTransition(async () => {
      let problem: ChangeResult;
      try {
        problem = await change();
      } catch (error) {
        // `redirect()` in the action also arrives here, and Next has to handle that one.
        unstable_rethrow(error);
        problem = "Couldn’t save it. Try again.";
      }
      if (problem) toast(problem);
      else
        toast(
          done,
          undo && {
            undo: () =>
              startTransition(async () => {
                const undoProblem = await undo();
                if (undoProblem) toast(undoProblem);
              }),
          },
        );
    });

  return [run, isSaving] as const;
}
