"use client";

import { useEffect, useRef } from "react";

/** Every shortcut is Alt (Option on a Mac) and a key, so none of them gets in
 *  the way of typing, the games, or the browser the site itself is in. */
export const SHORTCUTS = [
  {
    group: "Open",
    keys: [
      { key: "1 to 7", does: "The icons down the left, in order" },
      { key: "S", does: "Start menu" },
      { key: "T", does: "Terminal" },
      { key: "B", does: "Web browser" },
      { key: "G", does: "Arcade" },
      { key: "/", does: "This list" },
    ],
  },
  {
    group: "Windows",
    keys: [
      { key: "Q", does: "Next window" },
      { key: "W", does: "Close" },
      { key: "M", does: "Minimise" },
      { key: "Enter", does: "Maximise or restore" },
      { key: "K", does: "Monitor view or full screen" },
    ],
  },
  {
    group: "In the web browser",
    keys: [
      { key: "L", does: "Address bar" },
      { key: "N", does: "New tab" },
      { key: "X", does: "Close tab" },
      { key: "R", does: "Reload or stop" },
      { key: "[ and ]", does: "Back and forward" },
    ],
  },
] as const;

type Actions = {
  /** Panel ids Alt+1… open, in order. */
  icons: string[];
  openPanel: (id: string) => void;
  toggleFullscreen: () => void;
  focusedId: string | null;
  close: (id: string) => void;
  minimize: (id: string) => void;
  next: () => void;
};

/** The browser's own buttons, by `data-nv`: pressing one is the shortcut. */
const BROWSER: Record<string, string> = {
  KeyL: "address",
  KeyN: "new",
  KeyX: "close",
  KeyR: "reload",
  BracketLeft: "back",
  BracketRight: "forward",
};

/** What the key prints without Alt: "KeyS" is s. */
const plain = (code: string) => code.replace(/^(Key|Digit)/, "").toLowerCase();

export function useShortcuts(actions: Actions) {
  const latest = useRef(actions);
  latest.current = actions;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.repeat) return;
      if (e.getModifierState("AltGraph")) return;
      // On a Mac, Option types characters (# is Option+3 on a UK keyboard):
      // leave those alone while there's somewhere to type them.
      const field = (e.target as Element | null)?.closest?.("input, textarea");
      const composed =
        e.key === "Dead" || (e.key.length === 1 && e.key.toLowerCase() !== plain(e.code));
      if (field && composed && /^(Key|Digit)/.test(e.code)) return;

      const a = latest.current;
      const top = a.focusedId;
      const run = (): boolean => {
        const nv = BROWSER[e.code];
        if (nv && top === "browser") {
          const el = document.querySelector<HTMLElement>(`.nv [data-nv="${nv}"]`);
          if (nv === "address") el?.focus();
          else el?.click();
          return true;
        }
        const digit = /^Digit([1-9])$/.exec(e.code)?.[1];
        if (digit) {
          const id = a.icons[Number(digit) - 1];
          if (id) a.openPanel(id);
          return !!id;
        }
        switch (e.code) {
          case "KeyS":
            document.querySelector<HTMLElement>(".rd-start__btn")?.click();
            return true;
          case "KeyT":
            a.openPanel("terminal");
            return true;
          case "KeyB":
            a.openPanel("browser");
            return true;
          case "KeyG":
            a.openPanel("arcade");
            return true;
          case "Slash":
            a.openPanel("shortcuts");
            return true;
          case "KeyQ":
            a.next();
            return true;
          case "KeyK":
            a.toggleFullscreen();
            return true;
          case "KeyW":
            if (top) a.close(top);
            return true;
          case "KeyM":
            if (top) a.minimize(top);
            return true;
          case "Enter":
            document
              .querySelector<HTMLElement>(`[data-window-id="${top}"] [data-window-max]`)
              ?.click();
            return true;
        }
        return false;
      };
      if (run()) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
}
