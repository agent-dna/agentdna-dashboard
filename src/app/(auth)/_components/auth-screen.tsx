"use client";

import "@/styles/auth.css";

import Image from "next/image";
import { type ComponentType, useEffect, useState } from "react";

import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";

import { rememberRole, showView, useView, type View, views } from "../_lib/views";
import { ArtCanvas } from "./art-canvas";
import { ForgotView, ResetView } from "./reset-views";
import { type Screen, ScreenContext, type Typed } from "./screen-context";
import { AdminView, CodeView, EmailView, PasswordView } from "./sign-in-views";
import { SignUpView } from "./sign-up-view";

/** How long the white card takes to grow into the dashboard's own card. */
const LEAVE_MS = 380;

const forms: Record<View, ComponentType> = {
  signin: EmailView,
  password: PasswordView,
  admin: AdminView,
  code: CodeView,
  forgot: ForgotView,
  reset: ResetView,
  register: SignUpView,
};

/** Sign in, create account and reset password: the artwork on the left, one form at a time on the right. */
export function AuthScreen({ initialView }: { initialView: View }) {
  const [typed, setTyped] = useState<Typed>({ email: "", username: "", name: "" });
  const [notice, setNotice] = useState<{ view: View; text: string }>();
  const [codeSent, setCodeSent] = useState<Screen["codeSent"]>({ wait: 0, count: 0 });
  const [passwordView, setPasswordView] = useState<Screen["passwordView"]>("password");
  const [isLeaving, setIsLeaving] = useState(false);

  const address = useView(initialView);
  // The code views need to know who the code went to, which a reload forgets.
  const view = (address === "code" || address === "reset") && !codeSent.count ? "signin" : address;
  const Form = forms[view];

  useEffect(() => {
    document.title = `${views[view].title} | ${siteConfig.name}`;
  }, [view]);

  useEffect(() => {
    // Back from the dashboard, from the browser's own cache.
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) location.reload();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  const screen: Screen = {
    typed,
    keep: (name, value) => setTyped((kept) => ({ ...kept, [name]: value })),
    show: (next, text) => {
      setNotice(text ? { view: next, text } : undefined);
      if (next === "forgot") setPasswordView(view === "admin" ? "admin" : "password");
      if (next !== address) showView(next);
    },
    notice: notice?.view === view ? notice.text : undefined,
    codeSent,
    onCodeSent: (wait) => setCodeSent(({ count }) => ({ wait, count: count + 1 })),
    passwordView,
    enter: (role) => {
      rememberRole(role);
      setIsLeaving(true);
      const isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      // A full page load: the router would keep this screen, and what it fetched before signing in.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      setTimeout(() => location.assign("/"), isCalm ? 0 : LEAVE_MS);
    },
  };

  return (
    <div className={cn("lgn", isLeaving && "go")} data-v={view}>
      <aside className="lgn-l">
        <ArtCanvas drawing="strand" isPaused={isLeaving} />
        <Image
          className="lgn-logo"
          src="/assets/logo-agentdna-white.png"
          width={124}
          height={28}
          alt="AgentDNA"
          priority
          unoptimized
        />
        <p>
          The control plane for AI agent
          <br />
          observability &amp; security
        </p>
      </aside>
      <main className="lgn-r">
        <ArtCanvas drawing="dots" isPaused={isLeaving} />
        <div className="lgn-f">
          <ScreenContext value={screen}>
            <Form key={view} />
          </ScreenContext>
        </div>
      </main>
    </div>
  );
}
