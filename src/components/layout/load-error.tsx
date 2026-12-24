"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { Button } from "@/components/ix/button";
import type { ApiError } from "@/lib/api/types";

/** Shown in place of a page's content when its data can't be loaded. `what` is e.g. "incidents". */
export function LoadError({ what, error }: { what: string; error: ApiError }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const isForbidden = error === "forbidden";
  return (
    <section className="ix-card gx">
      <div className="ix-empty">
        <b>{isForbidden ? `Your account can’t see ${what}` : `Couldn’t load ${what}`}</b>
        <span>
          {isForbidden
            ? "Ask an admin for access."
            : "The dashboard API didn’t respond as expected."}
        </span>
        {isForbidden ? null : (
          <Button disabled={isPending} onClick={() => startTransition(() => router.refresh())}>
            Try again
          </Button>
        )}
      </div>
    </section>
  );
}
