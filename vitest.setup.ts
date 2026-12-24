import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// Throws when imported outside a Server Component build. Tests run without one.
vi.mock("server-only", () => ({}));

afterEach(() => {
  cleanup();
});
