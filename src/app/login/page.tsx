import type { Metadata } from "next";

import { Card } from "@/components/ix/card";

import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

// TEMPORARY: a plain form to get a session until the designed sign-in page exists. To replace it,
// delete this folder; `signIn` in `lib/api/session.ts` stays.
export default function LoginPage() {
  return (
    <main className="grid flex-1 place-items-center bg-canvas p-4">
      <Card className="w-full max-w-sm p-6">
        <h1 className="mb-5 text-base font-semibold">Sign in to AgentDNA</h1>
        <LoginForm />
      </Card>
    </main>
  );
}
