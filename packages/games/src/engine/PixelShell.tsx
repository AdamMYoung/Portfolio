"use client";

import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { ART, type ArtName, PAL } from "../arcade/art.ts";
import type { Cartridge, Run } from "../arcade/cartridge.ts";
import { canvasPainter, H, type Painter, W } from "../arcade/painter.ts";
import { bestScores, setSound, soundOn, submitScore } from "../arcade/scores.ts";
import { playSfx } from "./chip.ts";
import { isTouch, TouchPad, useGameInput } from "./input";

type Phase = "title" | "playing" | "over";

const still = () => document.documentElement.dataset.motion === "off";

/** The same line for a thumb: "space: nitro" is about the button called Nitro. */
const forThumbs = (line: string, cart: Cartridge) =>
  isTouch() && cart.fire
    ? line.replace(/^space:/, `${cart.fire.toLowerCase()}:`).replace("press space", "then snap")
    : line;

function titleScreen(p: Painter, cart: Cartridge, art: ArtName, best: number, blink: boolean) {
  const main = `rgb(${cart.rgb})`;
  p.rect(0, 0, W, H, "#0b0420");
  for (let y = 0; y < H; y += 4) p.rect(0, y, W, 1, "#120830");
  p.rect(0, 0, W, 2, main);
  p.rect(0, H - 2, W, 2, main);
  const scale = cart.title.length * 8 > W - 8 ? 1 : 2;
  p.text(cart.title, W / 2 + 1, 16 + 1, "#7b2ff7", "center", scale);
  p.text(cart.title, W / 2, 16, main, "center", scale);
  ART[art].forEach((row, j) => {
    [...row].forEach((ch, i) => {
      const c = PAL[ch];
      if (c) p.rect(W / 2 - 18 + i * 3, 34 + j * 3, 3, 3, c);
    });
  });
  cart.howTo.forEach((line, i) => {
    p.text(forThumbs(line, cart), W / 2, 80 + i * 9, "#c8fff4", "center");
  });
  if (blink) p.text(isTouch() ? "tap to start" : "press space", W / 2, 114, "#ffce54", "center");
  p.text(best ? `best ${best}${cart.unit ?? ""}` : "no best yet", W / 2, 128, "#a56bff", "center");
}

function overScreen(
  p: Painter,
  cart: Cartridge,
  end: { score: number; message: string; record: boolean },
  best: number,
  blink: boolean
) {
  p.rect(12, 38, W - 24, 68, `rgb(${cart.rgb})`);
  p.rect(13, 39, W - 26, 66, "#0b0420");
  p.text(end.record ? "new best!" : "game over", W / 2, 46, "#ffce54", "center", 2);
  p.text(`${end.score}${cart.unit ?? ""}`, W / 2, 63, "#fff6e4", "center", 2);
  p.text(end.message, W / 2, 80, "#c8fff4", "center");
  if (blink)
    p.text(isTouch() ? "tap: play again" : "space: play again", W / 2, 93, "#ff8fd0", "center");
  else p.text(`best ${best}${cart.unit ?? ""}`, W / 2, 93, "#a56bff", "center");
}

/** The 8-bit cabinet: a 160×144 canvas scaled up in whole-looking pixels, with
 *  the title screen, game over, best score, sound and controls every cartridge
 *  shares. No PixiJS: a cartridge is a plain step function and a draw function. */
export function PixelShell({
  cart,
  art,
  extra,
}: {
  cart: Cartridge;
  art: ArtName;
  /** Goes in the bar beside Pause (the arcade's "All games"). */
  extra?: ReactNode;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState(
    () => `${cart.title}. ${isTouch() ? "Tap the screen" : "Press Space"} to start.`
  );
  const [paused, setPaused] = useState(false);
  const [sound, setSoundState] = useState(soundOn);
  const pausedRef = useRef(paused);
  const soundRef = useRef(sound);
  const phase = useRef<Phase>("title");
  const runRef = useRef<Run | null>(null);

  const togglePause = useCallback(() => {
    pausedRef.current = !pausedRef.current;
    setPaused(pausedRef.current);
  }, []);
  const input = useGameInput(hostRef, togglePause);

  useEffect(() => {
    hostRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const painter = canvasPainter(ctx);
    let run: Run | null = null;
    let end = { score: 0, message: "", record: false };
    let best = bestScores()[cart.id] ?? 0;
    let raf = 0;
    let last = performance.now();
    let overAt = 0;
    phase.current = "title";

    const sfx: Parameters<Cartridge["start"]>[0]["sfx"] = (name) => {
      if (soundRef.current) playSfx(name);
    };
    const start = () => {
      phase.current = "playing";
      setStatus("Go!");
      overAt = 0;
      run = cart.start({
        say: setStatus,
        sfx,
        random: Math.random,
        over: (score, message) => {
          if (phase.current !== "playing") return;
          phase.current = "over";
          overAt = performance.now();
          const record = submitScore(cart.id, score);
          best = Math.max(best, score);
          end = { score, message, record };
          sfx("over");
          setStatus(
            `${record ? "New best" : "Game over"}: ${score}${cart.unit ?? ""}. ${message}. ${isTouch() ? "Tap the screen" : "Press Space"} to play again.`
          );
        },
      });
      runRef.current = run;
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (document.hidden) return;
      const held = input.current;
      const blink = still() || Math.floor(now / 550) % 2 === 0;
      if (phase.current === "playing" && run) {
        if (!pausedRef.current) run.tick(dt, held);
        run.draw(painter);
        if (pausedRef.current) {
          painter.rect(0, 62, W, 19, "#0b0420");
          painter.text("paused", W / 2, 67, "#ffce54", "center", 2);
        }
      } else if (held.fire && !pausedRef.current && now - overAt > 500) start();
      if (phase.current === "title") titleScreen(painter, cart, art, best, blink);
      else if (phase.current === "over") {
        run?.draw(painter);
        overScreen(painter, cart, end, best, blink);
      }
      held.fire = false;
      held.pressed.clear();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [cart, art, input]);

  return (
    <div className="pg-game pg-game--pixel">
      <div
        ref={hostRef}
        className="pg-game__stage"
        role="application"
        aria-label={`${cart.title}. ${cart.controls}`}
        aria-roledescription="game"
        tabIndex={0}
        onPointerDown={(e) => {
          hostRef.current?.focus();
          if (phase.current !== "playing") {
            input.current.fire = true;
            return;
          }
          const box = canvasRef.current?.getBoundingClientRect();
          if (!box || pausedRef.current) return;
          // The picture is fitted inside the canvas's box, so it may have bars.
          const scale = Math.min(box.width / W, box.height / H);
          runRef.current?.tap?.(
            (e.clientX - box.left - (box.width - W * scale) / 2) / scale,
            (e.clientY - box.top - (box.height - H * scale) / 2) / scale,
            input.current
          );
        }}
      >
        <canvas ref={canvasRef} width={W} height={H} />
      </div>
      <p className="pg-game__status" role="status" aria-live="polite">
        {status}
      </p>
      <div className="pg-game__bar">
        {extra}
        <button type="button" className="rd-btn" onClick={togglePause} aria-pressed={paused}>
          {paused ? "Resume" : "Pause"}
        </button>
        <button
          type="button"
          className="rd-btn"
          aria-pressed={sound}
          onClick={() => {
            soundRef.current = !sound;
            setSound(!sound);
            setSoundState(!sound);
            if (!sound) playSfx("good");
          }}
        >
          Sound: {sound ? "on" : "off"}
        </button>
        <span className="pg-game__hint">{cart.controls}</span>
      </div>
      <TouchPad kind={cart.touch} input={input} fire={cart.fire} />
    </div>
  );
}
