import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, it } from "vitest";

import { WorkspaceProviders } from "@/components/workspace/workspace-providers";

import { SidePanel } from "./side-panel";

function Example() {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button onClick={() => setIsOpen(true)}>Open</button>
      {isOpen ? (
        <SidePanel
          label="Intent"
          title="Intent"
          footer={<button>Last</button>}
          onClose={() => setIsOpen(false)}
        >
          Body
        </SidePanel>
      ) : null}
    </>
  );
}

it("takes focus, keeps it inside, and gives it back on Escape", async () => {
  const user = userEvent.setup();
  render(
    <WorkspaceProviders>
      <Example />
    </WorkspaceProviders>,
  );
  const opener = screen.getByRole("button", { name: "Open" });
  await user.click(opener);
  expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
  await user.tab({ shift: true });
  expect(screen.getByRole("button", { name: "Last" })).toHaveFocus();
  await user.tab();
  expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(opener).toHaveFocus();
});
