"use client";

import { useEffect } from "react";

import { Button } from "@/components/ix/button";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    // TODO: report to your error tracking service (Sentry, Datadog, …)
    console.error(error);
  }, [error]);

  const digest =
    error instanceof Error && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : undefined;

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 px-6 py-24 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="text-foreground/70">An unexpected error occurred. Please try again.</p>
      {digest ? <p className="font-mono text-xs text-foreground/50">Error ID: {digest}</p> : null}
      <Button variant="dark" onClick={() => retry()}>
        Try again
      </Button>
    </main>
  );
}
