import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ConfirmOptions } from "./overlay-context";
import { OverlayProvider, TOAST_MS, TOAST_UNDO_MS } from "./overlay-provider";
import { useConfirm } from "./use-confirm";
import { useToast } from "./use-toast";

function ToastButtons({ undo }: { undo?: () => void }) {
  const toast = useToast();
  return (
    <>
      <button type="button" onClick={() => toast("Live updates paused")}>
        Plain
      </button>
      <button
        type="button"
        onClick={() =>
          toast(
            <>
              Resolved INC-48216 <span className="muted">· logged</span>
            </>,
            { undo },
          )
        }
      >
        With undo
      </button>
    </>
  );
}

const resolve: ConfirmOptions = {
  title: "Resolve INC-48216?",
  body: "Mark this critical incident as handled.",
  action: "Resolve incident",
};

function ConfirmButton({
  options = resolve,
  onResult,
}: {
  options?: ConfirmOptions;
  onResult: (confirmed: boolean) => void;
}) {
  const confirm = useConfirm();
  return (
    <button type="button" onClick={() => void confirm(options).then(onResult)}>
      Open
    </button>
  );
}

function toastRegion() {
  const region = document.querySelector(".toasts");
  if (!(region instanceof HTMLElement)) throw new Error("no .toasts region");
  return region;
}

afterEach(() => {
  vi.useRealTimers();
});

describe("toasts", () => {
  it("renders the .toasts live region in <body>", () => {
    render(
      <OverlayProvider>
        <p>page</p>
      </OverlayProvider>,
    );
    const region = toastRegion();
    expect(region.parentElement).toBe(document.body);
    expect(region).toHaveAttribute("aria-live", "polite");
    expect(region).toBeEmptyDOMElement();
  });

  it("shows a toast for 3.2 s", () => {
    vi.useFakeTimers();
    render(
      <OverlayProvider>
        <ToastButtons />
      </OverlayProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Plain" }));
    const t = within(toastRegion()).getByText("Live updates paused");
    expect(t.tagName).toBe("SPAN");
    expect(t.parentElement).toHaveClass("toast");
    expect(within(toastRegion()).queryByRole("button")).toBeNull();

    act(() => vi.advanceTimersByTime(TOAST_MS - 1));
    expect(within(toastRegion()).getByText("Live updates paused")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(toastRegion()).toBeEmptyDOMElement();
    expect(TOAST_MS).toBe(3200);
  });

  it("keeps a toast with Undo for 6 s", () => {
    vi.useFakeTimers();
    render(
      <OverlayProvider>
        <ToastButtons undo={() => {}} />
      </OverlayProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "With undo" }));
    expect(within(toastRegion()).getByText("· logged")).toHaveClass("muted");

    act(() => vi.advanceTimersByTime(TOAST_MS));
    expect(within(toastRegion()).getByRole("button", { name: "Undo" })).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(TOAST_UNDO_MS - TOAST_MS));
    expect(toastRegion()).toBeEmptyDOMElement();
    expect(TOAST_UNDO_MS).toBe(6000);
  });

  it("runs undo, removes the toast and shows Undone", async () => {
    const undo = vi.fn();
    render(
      <OverlayProvider>
        <ToastButtons undo={undo} />
      </OverlayProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "With undo" }));
    await userEvent.click(within(toastRegion()).getByRole("button", { name: "Undo" }));

    expect(undo).toHaveBeenCalledOnce();
    expect(within(toastRegion()).queryByText(/Resolved INC-48216/)).toBeNull();
    expect(within(toastRegion()).getByText("Undone")).toBeInTheDocument();
  });

  it("stacks toasts, but one with Undo replaces the earlier ones", async () => {
    render(
      <OverlayProvider>
        <ToastButtons undo={() => {}} />
      </OverlayProvider>,
    );
    const texts = () => [...toastRegion().querySelectorAll(".toast")].map((el) => el.textContent);
    const click = (name: string) => userEvent.click(screen.getByRole("button", { name }));

    await click("With undo");
    await click("Plain");
    expect(texts()).toEqual(["Resolved INC-48216 · loggedUndo", "Live updates paused"]);
    await click("With undo");
    expect(texts()).toEqual(["Resolved INC-48216 · loggedUndo"]);
  });
});

describe("confirm dialog", () => {
  it("is an alertdialog with the prototype's markup, focused on the action", async () => {
    render(
      <OverlayProvider>
        <ConfirmButton onResult={() => {}} />
      </OverlayProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Open" }));

    const dialog = screen.getByRole("alertdialog", { name: "Resolve INC-48216?" });
    expect(dialog).toHaveClass("dialog");
    expect(dialog).toHaveAccessibleDescription("Mark this critical incident as handled.");
    expect(dialog.parentElement).toBe(document.body);
    expect(within(dialog).getByRole("heading", { level: 2 })).toHaveTextContent(resolve.title);
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveAttribute("class", "btn");
    const action = within(dialog).getByRole("button", { name: "Resolve incident" });
    expect(action).toHaveAttribute("class", "btn primary");
    expect(action).toHaveFocus();

    const scrim = dialog.previousElementSibling;
    expect(scrim).toHaveClass("scrim");
    expect(scrim).toHaveStyle({ zIndex: "94" });
  });

  it("uses the red destructive button when asked", async () => {
    render(
      <OverlayProvider>
        <ConfirmButton
          options={{ ...resolve, action: "Revoke access", destructive: true }}
          onResult={() => {}}
        />
      </OverlayProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByRole("button", { name: "Revoke access" })).toHaveAttribute(
      "class",
      "btn destructive",
    );
  });

  it("resolves true from the action button and closes", async () => {
    const onResult = vi.fn();
    render(
      <OverlayProvider>
        <ConfirmButton onResult={onResult} />
      </OverlayProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    await userEvent.click(screen.getByRole("button", { name: "Resolve incident" }));

    expect(onResult).toHaveBeenCalledExactlyOnceWith(true);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(document.querySelector(".scrim")).toBeNull();
  });

  it("resolves false from Cancel", async () => {
    const onResult = vi.fn();
    render(
      <OverlayProvider>
        <ConfirmButton onResult={onResult} />
      </OverlayProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onResult).toHaveBeenCalledExactlyOnceWith(false);
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("resolves false from a scrim click", async () => {
    const onResult = vi.fn();
    render(
      <OverlayProvider>
        <ConfirmButton onResult={onResult} />
      </OverlayProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    const scrim = document.querySelector(".scrim");
    if (!(scrim instanceof HTMLElement)) throw new Error("no scrim");
    await userEvent.click(scrim);

    expect(onResult).toHaveBeenCalledExactlyOnceWith(false);
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("keeps Tab on its two buttons and gives focus back when it closes", async () => {
    render(
      <OverlayProvider>
        <ConfirmButton onResult={() => {}} />
      </OverlayProvider>,
    );
    const opener = screen.getByRole("button", { name: "Open" });
    await userEvent.click(opener);
    const cancel = screen.getByRole("button", { name: "Cancel" });
    const action = screen.getByRole("button", { name: "Resolve incident" });

    await userEvent.tab();
    expect(cancel).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(action).toHaveFocus();

    await userEvent.click(cancel);
    expect(opener).toHaveFocus();
  });

  it("cancels an open dialog when another one opens", async () => {
    const first = vi.fn();
    const second = vi.fn();
    function TwoConfirms() {
      const confirm = useConfirm();
      return (
        <button
          type="button"
          onClick={() => {
            void confirm(resolve).then(first);
            void confirm({ ...resolve, title: "Pause agent?" }).then(second);
          }}
        >
          Open both
        </button>
      );
    }
    render(
      <OverlayProvider>
        <TwoConfirms />
      </OverlayProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Open both" }));

    expect(first).toHaveBeenCalledExactlyOnceWith(false);
    expect(screen.getAllByRole("alertdialog")).toHaveLength(1);
    expect(screen.getByRole("alertdialog", { name: "Pause agent?" })).toBeInTheDocument();
    expect(second).not.toHaveBeenCalled();
  });
});
