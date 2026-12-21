"use client";

import { useCallback, useEffect, useState } from "react";

/** Is focus somewhere that should consume Escape itself (a window, a menu)? */
const ESCAPE_OWNED = ".rd-window, [role='menu'], [role='dialog']";

/**
 * Full-screen state for the monitor. Entering also asks the browser for real
 * full screen where it is supported (best effort: iOS Safari has no API, and
 * a refusal is fine — the monitor still fills the viewport). Leaving by any
 * route (button, Escape, the browser's own Escape) lands back here.
 *
 * Escape exits unless the keypress belongs to a window or menu, which close
 * on it first; so a second Escape leaves full screen.
 *
 * Starting `initial`ly on only fills the viewport: browsers grant real full
 * screen to a user gesture, never to a page load.
 */
export function useFullscreen(initial = false) {
  const [fullscreen, setFullscreen] = useState(initial);

  const enter = useCallback(() => {
    setFullscreen(true);
    document.documentElement.requestFullscreen?.().catch(() => {});
  }, []);

  const exit = useCallback(() => {
    setFullscreen(false);
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  }, []);

  const toggle = useCallback(() => (fullscreen ? exit() : enter()), [fullscreen, enter, exit]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest(ESCAPE_OWNED)) return;
      exit();
    };
    // The browser's own Escape never reaches keydown; it just leaves full
    // screen, so follow it.
    const onChange = () => {
      if (!document.fullscreenElement) setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onChange);
    };
  }, [fullscreen, exit]);

  return { fullscreen, enter, exit, toggle };
}
