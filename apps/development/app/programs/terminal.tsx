"use client";

import { getTheme, HIDDEN_THEMES, setTheme, THEMES } from "@portfolio/design-tokens";
import { useWindows } from "@portfolio/ui";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { capture } from "../consent";
import { useDesktop } from "../desktop-context";
import { CAT_EVENT, CRASH_EVENT, findSecret, found, SECRETS } from "../secrets";
import { loadFiles } from "../site-files";
import {
  type Ctx,
  complete,
  isKnownCommand,
  KONAMI,
  konamiProgress,
  makeFs,
  newSession,
  promptOf,
  type Result,
  run,
  type Session,
} from "../terminal/core";

type Line = { id: number; text: string; input?: boolean };

const BANNER = ["AY//OS 1.0 — type `help`. Tab completes. There are secrets.", ""];

export default function Terminal() {
  const desktop = useDesktop();
  const { close } = useWindows();
  const [lines, setLines] = useState<Line[]>(() => BANNER.map((text, id) => ({ id, text })));
  const [value, setValue] = useState("");
  const [ready, setReady] = useState(false);
  const session = useRef<Session | null>(null);
  const nextId = useRef(BANNER.length);
  const cursor = useRef<number | null>(null); // position while walking history
  const konami = useRef(0);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let live = true;
    loadFiles().then((files) => {
      if (!live) return;
      session.current = newSession(makeFs(files));
      setReady(true);
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (ready) inputRef.current?.focus();
  }, [ready]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll whenever output grows
  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [lines]);

  const push = (texts: string[], input = false) =>
    setLines((l) => [...l, ...texts.map((text) => ({ id: nextId.current++, text, input }))]);

  const context = (): Ctx => ({
    programs: desktop.programs,
    themes: [...THEMES],
    hiddenThemes: HIDDEN_THEMES.map((t) => t.id),
    theme: getTheme(),
    now: new Date(),
    secrets: SECRETS.map((x) => ({ ...x, found: found().includes(x.id) })),
  });

  const apply = (r: Result) => {
    if (r.clear) setLines([]);
    else push(r.out);
    if (r.theme) setTheme(r.theme);
    if (r.open) desktop.openPanel(r.open);
    if (r.fullscreen) desktop.toggleFullscreen();
    if (r.poweroff) desktop.powerOff();
    if (r.prank) {
      desktop.powerOff();
      setTimeout(desktop.powerOff, 2200);
    }
    if (r.cat) window.dispatchEvent(new Event(CAT_EVENT));
    if (r.crash) window.dispatchEvent(new Event(CRASH_EVENT));
    if (r.konami) findSecret("konami");
    if (r.prank) findSecret("rmrf");
    if (r.crash) findSecret("bsod");
    if (r.mounted) findSecret("floppy");
    if (r.exit) close("terminal");
  };

  const submit = (text: string) => {
    const s = session.current;
    if (!s) return;
    push([`${promptOf(s)} ${text}`], true);
    cursor.current = null;
    const c = context();
    const name = text.trim().split(/\s+/)[0] ?? "";
    if (name) capture("terminal_command", { command: isKnownCommand(name, c) ? name : "unknown" });
    apply(run(text, s, c));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const s = session.current;
    if (!s) return;

    // The Konami code works from the keyboard too, not just typed out.
    konami.current = konamiProgress(konami.current, e.key);
    if (konami.current === KONAMI.length) {
      konami.current = 0;
      submit("konami");
      setValue("");
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      submit(value);
      setValue("");
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const h = s.history;
      if (!h.length) return;
      const at = cursor.current ?? h.length;
      const next = Math.min(h.length, Math.max(0, at + (e.key === "ArrowUp" ? -1 : 1)));
      cursor.current = next === h.length ? null : next;
      setValue(h[next] ?? "");
    } else if (e.key === "Tab") {
      e.preventDefault();
      const r = complete(value, s);
      setValue(r.line);
      if (r.options.length) push([`${promptOf(s)} ${value}`, r.options.join("  ")], true);
    } else if (e.ctrlKey && e.key.toLowerCase() === "l") {
      e.preventDefault();
      setLines([]);
    } else if (e.ctrlKey && e.key.toLowerCase() === "c") {
      e.preventDefault();
      push([`${promptOf(s)} ${value}^C`], true);
      setValue("");
    } else if (e.key === "Escape" && value) {
      // Clear the line first; a second Escape closes the window as usual.
      e.stopPropagation();
      setValue("");
    }
  };

  const s = session.current;
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the input inside is the keyboard path; a click anywhere just focuses it
    <div className="term" onClick={() => inputRef.current?.focus()}>
      <div
        ref={logRef}
        className="term__log"
        role="log"
        aria-live="polite"
        aria-label="Terminal output"
      >
        {lines.map((l) => (
          <div key={l.id} className={l.input ? "term__line term__line--in" : "term__line"}>
            {l.text || " "}
          </div>
        ))}
      </div>
      <label className="term__row">
        <span className="term__prompt">{s ? promptOf(s) : "…"}</span>
        <input
          ref={inputRef}
          className="term__input"
          value={value}
          disabled={!ready}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          aria-label="Terminal input"
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
        />
      </label>
    </div>
  );
}
