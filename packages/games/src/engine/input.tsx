"use client";

import { type PointerEvent, type RefObject, useEffect, useRef } from "react";

export type InputState = {
  /** -1 to 1 on each axis — held state, for continuous movement. Keys give the
   *  ends; the on-screen slider gives everything between. */
  x: number;
  y: number;
  /** true for one frame after a fire press. */
  fire: boolean;
  /** Directions pressed since the last frame — for discrete/tap input.
   *  Values: "up" | "down" | "left" | "right". Cleared after each tick. */
  pressed: Set<string>;
};

/** How a game is played with a thumb: `slider` steers left and right, `stick` both
 *  ways, `swipe` takes turns on the screen itself (with a cross of buttons too),
 *  and `tap` means the things on the screen are the buttons. */
export type TouchPadKind = "slider" | "stick" | "swipe" | "tap" | "none";

/** Keyboard input for a game, live only while focus is inside `hostRef`. The
 *  same ref is written to by `<TouchPad>`. */
export function useGameInput(hostRef: RefObject<HTMLElement | null>, onPause: () => void) {
  const input = useRef<InputState>({ x: 0, y: 0, fire: false, pressed: new Set() });
  const keys = useRef<Set<string>>(new Set());

  useEffect(() => {
    const readAxes = () => {
      const k = keys.current;
      const left = k.has("ArrowLeft") || k.has("a");
      const right = k.has("ArrowRight") || k.has("d");
      const up = k.has("ArrowUp") || k.has("w");
      const down = k.has("ArrowDown") || k.has("s");
      input.current.x = (right ? 1 : 0) - (left ? 1 : 0);
      input.current.y = (down ? 1 : 0) - (up ? 1 : 0);
    };
    const DIR: Record<string, string> = {
      ArrowUp: "up",
      ArrowDown: "down",
      ArrowLeft: "left",
      ArrowRight: "right",
      w: "up",
      s: "down",
      a: "left",
      d: "right",
    };
    const onDown = (e: KeyboardEvent) => {
      if (!hostRef.current?.contains(document.activeElement)) return;
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === " " || e.key === "Enter") input.current.fire = true;
      if (e.key.toLowerCase() === "p") onPause();
      const norm = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const dir = DIR[norm];
      if (dir) input.current.pressed.add(dir);
      keys.current.add(norm);
      readAxes();
    };
    const onUp = (e: KeyboardEvent) => {
      keys.current.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
      readAxes();
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };
  }, [hostRef, onPause]);

  return input;
}

/** A finger rather than a mouse is the main way in. Only called in the browser. */
export const isTouch = () => window.matchMedia("(hover: none)").matches;

/** Swipes on the screen steer, each time the finger has gone far enough, so one
 *  long squiggle can make several turns. A tap without a swipe is `fire`. */
export function useSwipe(input: RefObject<InputState>) {
  const from = useRef<{ x: number; y: number; swiped: boolean } | null>(null);
  const FAR = 22;
  return {
    onPointerDown: (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      from.current = { x: e.clientX, y: e.clientY, swiped: false };
    },
    onPointerMove: (e: PointerEvent) => {
      const f = from.current;
      if (!f) return;
      const dx = e.clientX - f.x;
      const dy = e.clientY - f.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < FAR) return;
      const dir =
        Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down";
      input.current.pressed.clear();
      input.current.pressed.add(dir);
      from.current = { x: e.clientX, y: e.clientY, swiped: true };
    },
    onPointerUp: () => {
      if (from.current && !from.current.swiped) input.current.fire = true;
      from.current = null;
    },
    onPointerCancel: () => {
      from.current = null;
    },
  };
}

/** A thumb control that says how far it's pushed, from the middle: a slider, or
 *  a stick when it goes both ways. Letting go puts it back. The thumb is moved
 *  through CSS variables, so a drag never re-renders. */
function Stick({ both, input }: { both: boolean; input: RefObject<InputState> }) {
  const track = useRef<HTMLDivElement>(null);
  const finger = useRef<number | null>(null);

  const move = (x: number, y: number) => {
    input.current.x = x;
    input.current.y = both ? y : 0;
    track.current?.style.setProperty("--x", String(x));
    track.current?.style.setProperty("--y", String(both ? y : 0));
  };
  const follow = (e: PointerEvent) => {
    if (finger.current !== e.pointerId || !track.current) return;
    const box = track.current.getBoundingClientRect();
    // Full tilt well before the end, and a dead spot in the middle.
    const push = (at: number, start: number, size: number) => {
      const v = ((at - start) / size - 0.5) * 3;
      return Math.abs(v) < 0.15 ? 0 : Math.max(-1, Math.min(1, v));
    };
    move(push(e.clientX, box.left, box.width), push(e.clientY, box.top, box.height));
  };
  const release = (e: PointerEvent) => {
    if (finger.current !== e.pointerId) return;
    finger.current = null;
    move(0, 0);
  };
  return (
    <div
      ref={track}
      className={`pg-stick${both ? " pg-stick--both" : ""}`}
      onPointerDown={(e) => {
        if (finger.current !== null) return;
        finger.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        follow(e);
      }}
      onPointerMove={follow}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <span className="pg-stick__thumb" />
    </div>
  );
}

/** On-screen controls; CSS shows them on touch devices only. `fire` is what the
 *  big button says, and there isn't one without it. */
export function TouchPad({
  kind,
  input,
  fire,
}: {
  kind: TouchPadKind;
  input: RefObject<InputState>;
  fire?: string;
}) {
  if (kind === "none" || (kind === "tap" && !fire)) return null;
  const turn = (dir: string, glyph: string) => (
    <button
      type="button"
      tabIndex={-1}
      className={`pg-pad__btn pg-pad__${dir}`}
      onPointerDown={() => {
        input.current.pressed.add(dir);
      }}
    >
      {glyph}
    </button>
  );
  return (
    <div
      className={`pg-pad pg-pad--${kind}`}
      aria-hidden="true"
      onContextMenu={(e) => e.preventDefault()}
    >
      {kind === "swipe" ? (
        <div className="pg-pad__cross">
          {turn("up", "▲")}
          {turn("left", "◀")}
          {turn("right", "▶")}
          {turn("down", "▼")}
        </div>
      ) : null}
      {kind === "slider" || kind === "stick" ? (
        <Stick both={kind === "stick"} input={input} />
      ) : null}
      {fire ? (
        <button
          type="button"
          tabIndex={-1}
          className="pg-pad__btn pg-pad__fire"
          onPointerDown={() => {
            input.current.fire = true;
          }}
        >
          {fire}
        </button>
      ) : null}
    </div>
  );
}
