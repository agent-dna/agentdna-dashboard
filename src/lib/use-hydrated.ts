import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** `false` on the server and first browser render, then `true`. For values only the browser knows. */
export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
