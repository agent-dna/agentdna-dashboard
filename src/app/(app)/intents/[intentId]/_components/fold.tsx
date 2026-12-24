import { type ReactNode, useLayoutEffect, useRef } from "react";

import { cn } from "@/lib/utils";

/** Box that shrinks away while `isFolding`. CSS can't animate from an automatic height, so this measures it. */
export function Fold({
  isFolding,
  className,
  children,
}: {
  isFolding: boolean;
  className: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const box = ref.current;
    if (!box || !isFolding) return;
    box.style.height = `${box.offsetHeight}px`;
    // Reading the height applies it, so the next line starts a transition.
    void box.offsetHeight;
    box.style.height = "0px";
    return () => {
      box.style.height = "";
    };
  }, [isFolding]);

  return (
    <div ref={ref} className={cn(className, isFolding && "shut")}>
      {children}
    </div>
  );
}
