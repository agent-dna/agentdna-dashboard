/**
 * Puts `base` in the `preferred` order. An item `preferred` doesn't mention, such as a hidden or
 * newly added column, goes right after the item it follows in `base`.
 */
export function mergeOrder<T>(base: readonly T[], preferred: readonly T[]): T[] {
  const result = [...new Set(preferred)].filter((item) => base.includes(item));

  base.forEach((item, index) => {
    if (result.includes(item)) return;
    const previous = base.slice(0, index).findLast((other) => result.includes(other));
    result.splice(previous === undefined ? 0 : result.indexOf(previous) + 1, 0, item);
  });

  return result;
}
