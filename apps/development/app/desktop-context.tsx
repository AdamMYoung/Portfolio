"use client";

import { createContext, useContext } from "react";
import type { Program } from "./terminal/core";

/** What a program running inside the desktop can ask of it. */
export type DesktopApi = {
  /** Everything launchable, for `open` in the terminal. */
  programs: Program[];
  openPanel: (id: string) => void;
  /** Opens the window a site path belongs to, on that very page for the blog. */
  openPath: (path: string) => void;
  fullscreen: boolean;
  toggleFullscreen: () => void;
  /** Presses the monitor's power button. */
  powerOff: () => void;
};

export const DesktopContext = createContext<DesktopApi | null>(null);

export function useDesktop(): DesktopApi {
  const ctx = useContext(DesktopContext);
  if (!ctx) throw new Error("useDesktop must be used within <Desktop>");
  return ctx;
}

/** The same, for content that is also rendered outside the desktop (the no-JS copy). */
export const useMaybeDesktop = () => useContext(DesktopContext);
