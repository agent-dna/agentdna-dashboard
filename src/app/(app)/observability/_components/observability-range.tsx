"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";

import { Segmented } from "@/components/ui/segmented";
import { type RangeKey, rangeKeys } from "@/lib/routes";

import { observabilityHref } from "../_lib/url";

const options = rangeKeys.map((value) => ({ value, label: value }));

/** 24h / 7d / 30d. Keeps the picked agent. */
export function ObservabilityRange({ value, agent }: { value: RangeKey; agent?: string }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(value);
  return (
    <Segmented
      label="Date range"
      options={options}
      value={shown}
      onChange={(range) =>
        startTransition(() => {
          setShown(range);
          router.push(observabilityHref(range, agent), { scroll: false });
        })
      }
    />
  );
}
