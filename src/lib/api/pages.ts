import "server-only";

import { z } from "zod";

import { apiGet } from "@/lib/api/client";
import type { ApiResult } from "@/lib/api/types";

/** Asked for on every list. The API ignores it on most of them for now and answers 10 per page. */
const PAGE_SIZE = 100;
const AT_ONCE = 6;
/** Stops a very long list from keeping the page waiting. */
const MAX_PAGES = 150;

/** Treats a `null` list as empty. */
export const listOf = <T>(item: z.ZodType<T>) =>
  z
    .array(item)
    .nullish()
    .transform((items) => items ?? []);

export type AllPages<T> = {
  items: T[];
  /** In the API, also those that weren't loaded. */
  total: number;
  /** `false` when the list was longer than we load. */
  isComplete: boolean;
};

/**
 * Loads every page of a list, a few at a time. `listKey` is the name of the list in the response.
 * For a list sorted by newest first, `isOld` stops at the first item it is true for.
 *
 * `idOf` drops repeated items. The same one can be on two pages: when something new pushes the rest down
 * while we load, or when the API sorts by a value that several items share.
 */
export async function getAllPages<T>(
  path: `/${string}`,
  listKey: string,
  item: z.ZodType<T>,
  {
    idOf,
    query = {},
    isOld = () => false,
  }: {
    idOf: (item: T) => string;
    query?: Record<string, string>;
    isOld?: (item: T) => boolean;
  },
): Promise<ApiResult<AllPages<T>>> {
  const schema = z
    .object({ total: z.number(), totalPages: z.number(), [listKey]: listOf(item) })
    .transform((page) => ({
      total: page.total as number,
      totalPages: page.totalPages as number,
      items: page[listKey] as T[],
    }));
  const getPage = (page: number) => apiGet(path, { ...query, page, pageSize: PAGE_SIZE }, schema);

  const first = await getPage(1);
  if (!first.ok) return first;
  const { total, totalPages } = first.data;
  const items = [...first.data.items];
  const lastPage = Math.min(totalPages, MAX_PAGES);

  let next = 2;
  while (next <= lastPage && !items.some(isOld)) {
    const count = Math.min(AT_ONCE, lastPage - next + 1);
    const start = next;
    const pages = await Promise.all(Array.from({ length: count }, (_, i) => getPage(start + i)));
    for (const page of pages) {
      if (!page.ok) return page;
      items.push(...page.data.items);
    }
    next += count;
  }

  const unique = [...new Map(items.map((entry) => [idOf(entry), entry])).values()];
  const hasOld = unique.some(isOld);
  const isComplete = totalPages <= MAX_PAGES || hasOld;
  if (!isComplete) console.warn(`GET ${path}: only the first ${unique.length} of ${total} loaded`);
  else if (!hasOld && unique.length < total)
    console.warn(`GET ${path}: ${total - unique.length} of ${total} missing, others came twice`);
  return {
    ok: true,
    receivedAt: first.receivedAt,
    data: { items: unique.filter((entry) => !isOld(entry)), total, isComplete },
  };
}
