"use client";

import { useCallback, useEffect, useState } from "react";

/** Is focus somewhere that should consume Escape itself (a window, a menu)? */
const ESCAPE_OWNED = ".rd-window, [role='menu'], [role='dialog']";

/**
 * Full-screen state for the monitor: it fills the browser's viewport. It never
 * asks for the browser's own full-screen mode; the tab and its chrome stay put.
 *
 * Escape exits unless the keypress belongs to a window or menu, which close
 * on it first; so a second Escape leaves full screen.
 */
export function useFullscreen(initial = false) {
  const [fullscreen, setFullscreen] = useState(initial);

  const enter = useCallback(() => setFullscreen(true), []);
  const exit = useCallback(() => setFullscreen(false), []);
  const toggle = useCallback(() => setFullscreen((on) => !on), []);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest(ESCAPE_OWNED)) return;
      exit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen, exit]);

  return { fullscreen, enter, exit, toggle };
}
