"use client";

import { useScreen } from "./screen-context";

/** A view's title, and what just happened when the last view has something to say. */
export function Heading({ children }: { children: string }) {
  const { notice } = useScreen();
  return (
    <>
      <h1>{children}</h1>
      {notice ? (
        <p className="lgn-sub" role="status">
          {notice}
        </p>
      ) : null}
    </>
  );
}
