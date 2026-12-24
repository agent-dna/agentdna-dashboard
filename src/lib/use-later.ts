"use client";

import { useEffect, useState } from "react";

/**
 * The value of a promise from the server, or `initial` until it is there. For slow extras: unlike `use`,
 * it doesn't hide what is around it while it waits, so filters and open tabs stay as they are.
 * With a new promise, the old value stays until the new one arrives.
 */
export function useLater<T>(promise: Promise<T>, initial: T): T {
  const [value, setValue] = useState(initial);
  useEffect(() => {
    let isCurrent = true;
    promise.then(
      (result) => {
        if (isCurrent) setValue(() => result);
      },
      // The connection closed before it arrived. The page works without it.
      () => {},
    );
    return () => {
      isCurrent = false;
    };
  }, [promise]);
  return value;
}
