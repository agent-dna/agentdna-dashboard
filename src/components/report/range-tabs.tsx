"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";

import { Segmented } from "@/components/ui/segmented";
import { type RangeKey, rangeHref, rangeKeys, type RangePage } from "@/lib/routes";

const options = rangeKeys.map((value) => ({ value, label: value }));

/** 24h / 7d / 30d. The range lives in the URL, so the server renders the numbers for it. */
export function RangeTabs({ page, value }: { page: RangePage; value: RangeKey }) {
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
          router.push(rangeHref(page, range), { scroll: false });
        })
      }
    />
  );
}
