/// <reference path="./pixi-unsafe-eval.d.ts" />
"use client";

import type { Application } from "pixi.js";
import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import {
  type InputState,
  isTouch,
  TouchPad,
  type TouchPadKind,
  useGameInput,
  useSwipe,
} from "./input";

export type GameHandle = {
  /** Called once per rAF frame with delta seconds and current input. */
  tick: (dt: number, input: InputState) => void;
  destroy: () => void;
  /** Optional: react to a pause/resume. */
  setPaused?: (paused: boolean) => void;
};

type Props = {
  title: string;
  instructions: string;
  /** Build the game against an initialised Pixi app. */
  create: (app: Application, announce: (msg: string) => void) => GameHandle | Promise<GameHandle>;
  /** The on-screen controls, and what the big button is called (touch). */
  touchControls?: TouchPadKind;
  fire?: string;
  aspect?: number;
};

/**
 * Shared harness for the easter-egg games. Owns the Pixi lifecycle, the rAF
 * loop, pause-on-hidden, keyboard + touch input, and the accessibility shell
 * (labelled application region, live score/status announcements, visible
 * controls). Each game file stays tiny and framework-free.
 *
 * Pixi is only imported here, and this module is only ever reached through a
 * `dynamic(() => import("@portfolio/games/<game>"), { ssr: false })` call, so
 * the ~350 kB renderer never touches the initial bundle.
 */
export function GameShell({
  title,
  instructions,
  create,
  touchControls = "none",
  fire,
  aspect = 1,
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState("Loading…");
  const [paused, setPausedState] = useState(false);
  const pausedRef = useRef(false);
  const handleRef = useRef<GameHandle | null>(null);

  const announce = useCallback(
    (msg: string) =>
      setStatus(
        isTouch()
          ? msg.replace("Press Space", "Tap the screen").replace("press an arrow key", "swipe")
          : msg
      ),
    []
  );

  const setPaused = useCallback((next: boolean) => {
    pausedRef.current = next;
    setPausedState(next);
    handleRef.current?.setPaused?.(next);
  }, []);

  const togglePause = useCallback(() => setPaused(!pausedRef.current), [setPaused]);
  const input = useGameInput(hostRef, togglePause);

  const swipe = useSwipe(input);

  // --- pixi lifecycle + loop -----------------------------------------
  // The frame loop is Pixi's own ticker: it starts with the app and is torn
  // down by `app.destroy()`, so a StrictMode double-mount can't leave an
  // orphaned rAF running against a destroyed renderer.
  useEffect(() => {
    let cancelled = false;
    let app: Application | null = null;
    let handle: GameHandle | null = null;

    (async () => {
      const { Application: PixiApp } = await import("pixi.js");
      // Lets Pixi run without eval, which the Content-Security-Policy refuses.
      await import("pixi.js/unsafe-eval");
      const host = hostRef.current;
      if (cancelled || !host) return;

      const instance = new PixiApp();
      await instance.init({
        antialias: true,
        backgroundAlpha: 0,
        resizeTo: host,
        autoDensity: true,
        resolution: Math.min(2, window.devicePixelRatio || 1),
      });
      if (cancelled) {
        instance.destroy(true, { children: true });
        return;
      }
      app = instance;
      host.appendChild(instance.canvas);
      instance.canvas.setAttribute("aria-hidden", "true");

      handle = await create(instance, announce);
      if (cancelled) {
        handle?.destroy();
        instance.destroy(true, { children: true });
        return;
      }
      handleRef.current = handle;
      setStatus((s) => (s === "Loading…" ? "Ready" : s));

      instance.ticker.add((ticker) => {
        if (pausedRef.current || document.hidden || !handle) return;
        const dt = Math.min(0.05, ticker.deltaMS / 1000);
        handle.tick(dt, input.current);
        input.current.fire = false;
        input.current.pressed.clear();
      });
    })();

    // No explicit pause-on-hidden: the ticker callback already skips work while
    // `document.hidden`, and resumes on its own when the tab is shown again.
    return () => {
      cancelled = true;
      handleRef.current = null;
      handle?.destroy();
      app?.destroy(true, { children: true });
    };
  }, [create, announce, input]);

  return (
    <div className="pg-game">
      <div
        ref={hostRef}
        className="pg-game__stage"
        role="application"
        aria-label={`${title}. ${instructions}`}
        aria-roledescription="game"
        tabIndex={0}
        {...swipe}
        onPointerDown={(e) => {
          hostRef.current?.focus();
          swipe.onPointerDown(e);
        }}
        style={{ "--pg-aspect": aspect } as CSSProperties}
      />
      <p className="pg-game__status" role="status" aria-live="polite">
        {status}
      </p>
      <div className="pg-game__bar">
        <button
          type="button"
          className="rd-btn"
          onClick={() => setPaused(!paused)}
          aria-pressed={paused}
        >
          {paused ? "Resume" : "Pause"}
        </button>
        <span className="pg-game__hint">{instructions}</span>
      </div>

      <TouchPad kind={touchControls} input={input} fire={fire} />
    </div>
  );
}
