import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { useOverlayLayer } from "@/components/overlays/overlay-context";
import { useConfirm } from "@/components/overlays/use-confirm";

import { WorkspaceProviders } from "./workspace-providers";

/** Stands in for the popover (T07): an overlay that registers in the Escape order while open. */
function FakePopover({ onClose }: { onClose: () => void }) {
  const [open, setOpen] = useState(true);
  useOverlayLayer(
    "popover",
    () => {
      setOpen(false);
      onClose();
    },
    open,
  );
  return open ? <div role="menu" aria-label="Assign to" /> : null;
}

function OpenConfirm({ onResult }: { onResult: (confirmed: boolean) => void }) {
  const confirm = useConfirm();
  return (
    <button
      type="button"
      onClick={() =>
        void confirm({ title: "Pause agent?", body: "Held until resumed.", action: "Pause" }).then(
          onResult,
        )
      }
    >
      Open
    </button>
  );
}

describe("ShortcutsHandler", () => {
  it("closes the dialog first on Escape, then the popover under it", async () => {
    const onResult = vi.fn();
    const onPopoverClose = vi.fn();
    render(
      <WorkspaceProviders>
        <FakePopover onClose={onPopoverClose} />
        <OpenConfirm onResult={onResult} />
      </WorkspaceProviders>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(onResult).toHaveBeenCalledExactlyOnceWith(false);
    expect(onPopoverClose).not.toHaveBeenCalled();
    expect(screen.getByRole("menu")).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    expect(onPopoverClose).toHaveBeenCalledOnce();
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("leaves Escape alone when no overlay is open", async () => {
    const onKeyDown = vi.fn((event: KeyboardEvent) => event.defaultPrevented);
    render(
      <WorkspaceProviders>
        <p>page</p>
      </WorkspaceProviders>,
    );
    document.addEventListener("keydown", onKeyDown);
    await userEvent.keyboard("{Escape}");
    document.removeEventListener("keydown", onKeyDown);
    expect(onKeyDown).toHaveReturnedWith(false);
  });
});
