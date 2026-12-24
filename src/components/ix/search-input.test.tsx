import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { SearchInput } from "./search-input";

function Search() {
  const [value, setValue] = useState("");
  return (
    <>
      <SearchInput label="Search agents" shortcut="/" value={value} onValueChange={setValue} />
      <textarea aria-label="Notes" />
    </>
  );
}

describe("SearchInput", () => {
  it("focuses on its shortcut without typing the key", async () => {
    render(<Search />);
    await userEvent.keyboard("/");
    expect(screen.getByRole("searchbox", { name: "Search agents" })).toHaveFocus();
    expect(screen.getByRole("searchbox")).toHaveValue("");
  });

  it("leaves the shortcut key alone while typing elsewhere", async () => {
    render(<Search />);
    await userEvent.type(screen.getByLabelText("Notes"), "a/b");
    expect(screen.getByLabelText("Notes")).toHaveValue("a/b");
  });

  it("clears on Escape, then leaves the field", async () => {
    render(<Search />);
    const input = screen.getByRole("searchbox");
    await userEvent.type(input, "build{Escape}");
    expect(input).toHaveValue("");
    expect(input).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(input).not.toHaveFocus();
  });
});
