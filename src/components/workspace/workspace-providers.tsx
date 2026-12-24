"use client";

import type { ReactNode } from "react";

import { OverlayProvider } from "@/components/overlays/overlay-provider";
import { TooltipProvider } from "@/components/overlays/tooltip";

import { PaletteProvider } from "./command-palette";
import { ShortcutsHandler } from "./shortcuts-handler";

/** Client state every signed-in page shares. Mounted once in `(app)/layout.tsx`, so it survives navigation. */
export function WorkspaceProviders({ children }: { children: ReactNode }) {
  return (
    <OverlayProvider>
      <TooltipProvider>
        <PaletteProvider>
          <ShortcutsHandler />
          {children}
        </PaletteProvider>
      </TooltipProvider>
    </OverlayProvider>
  );
}
