import type { Metadata } from "next";

import { AuthScreen } from "../_components/auth-screen";

export const metadata: Metadata = { title: "Create account" };

export default function SignUpPage() {
  return <AuthScreen initialView="register" />;
}
