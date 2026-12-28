import { expect, it, vi } from "vitest";

import type { ComboIntent } from "./combos";

vi.mock("server-only", () => ({}));

const { toCombos } = await import("./combos");

const intent = (intentID: string, agents: string[], apps: string[]): ComboIntent => ({
  intentID,
  agents: agents.map((did) => ({ did, name: did.toUpperCase() })),
  appCalls: apps.map((appDID) => ({ appDID })),
});

it("counts each intent once, whatever the order of its agents and calls", () => {
  const { items, intents } = toCombos(
    [
      intent("1", ["a", "b"], ["mail", "files", "mail"]),
      intent("1", ["a", "b"], ["mail", "files", "mail"]),
      intent("2", ["b", "a"], ["files", "mail"]),
      intent("3", ["a"], []),
    ],
    new Set(["b"]),
    new Map([["mail", "Mail"]]),
  );
  expect(intents).toBe(3);
  expect(items.map((combo) => combo.intents)).toEqual([2, 1]);
  // Only "b" is called by the person, so it handed over to "a".
  expect(items[0]).toMatchObject({ isHandOver: true, agents: [{ id: "b" }, { id: "a" }] });
  expect(items[0]?.apps.map((app) => app.name)).toEqual(["files", "Mail"]);
  expect(items[1]).toMatchObject({ isHandOver: false, apps: [] });
});

it("doesn't claim an order when the person calls both agents", () => {
  const { items } = toCombos([intent("1", ["a", "b"], [])], new Set(["a", "b"]), new Map());
  expect(items[0]?.isHandOver).toBe(false);
});
