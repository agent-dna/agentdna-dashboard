"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { MenuButton, MenuCheck } from "@/components/overlays/menu";
import { useOverlays } from "@/components/overlays/overlay-context";
import { Icon } from "@/components/ui/icon";
import type { Workspace } from "@/lib/api/workspace";
import { userHref } from "@/lib/routes";

import { signOut } from "./actions";
import { usePalette } from "./command-palette";

export function WorkspaceMenu({ name }: { name: string }) {
  const { toast } = useOverlays();
  return (
    <MenuButton
      className="ws"
      menuLabel="Workspaces"
      content={(close) => (
        <>
          <div className="ptitle">Workspaces</div>
          <button type="button" className="mi" onClick={close}>
            <span className="avatar rounded-[5px] bg-(--primary) text-white">{name.charAt(0)}</span>
            {name}
            <MenuCheck />
          </button>
          <button
            type="button"
            className="mi"
            onClick={() => {
              close();
              toast("Switching workspaces isn’t available yet");
            }}
          >
            <span className="avatar rounded-[5px]">S</span>
            {name} sandbox
          </button>
        </>
      )}
    >
      <span className="logo" aria-hidden="true">
        {name.charAt(0)}
      </span>
      {name}
      <Icon name="updown" />
    </MenuButton>
  );
}

export function SearchButton() {
  const { toggle } = usePalette();
  return (
    <button type="button" className="nav" onClick={toggle}>
      <Icon name="search" />
      Search
      <kbd aria-hidden="true">⌘K</kbd>
    </button>
  );
}

const HOME_VIEW_KEY = "agentdna.homeView";

const homeViews = [
  { key: "standard", label: "Standard", description: "Every detail in colour" },
  { key: "focus", label: "Status focus", description: "Status first, the rest recedes" },
] as const;
type HomeView = (typeof homeViews)[number]["key"];

/** Remembered in this browser. The design's stylesheet reads it from `<html data-view>`. */
function useHomeView() {
  const [view, setView] = useState<HomeView>("standard");

  useEffect(() => {
    const saved = localStorage.getItem(HOME_VIEW_KEY) === "focus" ? "focus" : "standard";
    document.documentElement.dataset.view = saved;
    // The server can't know the saved view, so it is read after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setView(saved);
  }, []);

  const change = (next: HomeView) => {
    setView(next);
    document.documentElement.dataset.view = next;
    localStorage.setItem(HOME_VIEW_KEY, next);
  };
  return [view, change] as const;
}

export function AccountMenu({ user }: { user: Workspace["user"] }) {
  const router = useRouter();
  const { toast } = useOverlays();
  const [view, setView] = useHomeView();
  const [isSigningOut, startTransition] = useTransition();

  return (
    <MenuButton
      className="account"
      menuLabel="Account"
      content={(close) => {
        const notYet = (what: string) => () => {
          close();
          toast(`${what} isn’t available yet`);
        };
        return (
          <>
            <div className="ptitle">Home view</div>
            {homeViews.map(({ key, label, description }) => (
              <button
                key={key}
                type="button"
                className="mi view"
                aria-pressed={view === key}
                onClick={() => {
                  close();
                  setView(key);
                  toast(
                    key === "focus"
                      ? "Status focus on · switch back from your profile"
                      : "Standard view on",
                  );
                }}
              >
                <span className="txt">
                  <b>{label}</b>
                  <span className="vdesc">{description}</span>
                </span>
                {view === key ? <MenuCheck /> : <span className="ck-space" />}
              </button>
            ))}
            <hr />
            <button
              type="button"
              className="mi"
              onClick={() => {
                close();
                router.push(userHref(user.id));
              }}
            >
              Profile
            </button>
            <button type="button" className="mi" onClick={notYet("Keyboard shortcuts")}>
              Keyboard shortcuts<span className="sub">?</span>
            </button>
            <hr />
            <button
              type="button"
              className="mi"
              disabled={isSigningOut}
              onClick={() => startTransition(() => signOut())}
            >
              Sign out
            </button>
          </>
        );
      }}
    >
      <span className="avatar">{user.initials}</span>
      <span className="who">
        <b>{user.name}</b>
        <span>{user.role}</span>
      </span>
    </MenuButton>
  );
}
