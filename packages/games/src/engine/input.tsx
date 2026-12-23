"use client";

import { type RefObject, useEffect, useRef } from "react";

export type InputState = {
  /** -1 / 0 / 1 on each axis — held state, for continuous movement. */
  x: number;
  y: number;
  /** true for one frame after a fire press. */
  fire: boolean;
  /** Directions pressed since the last frame — for discrete/tap input.
   *  Values: "up" | "down" | "left" | "right". Cleared after each tick. */
  pressed: Set<string>;
};

export type TouchPadKind = "dpad" | "horizontal" | "none";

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

/** On-screen d-pad + fire button; CSS shows it on touch devices only. */
export function TouchPad({ kind, input }: { kind: TouchPadKind; input: RefObject<InputState> }) {
  const hold = (axis: "x" | "y", value: number) => {
    const dir = axis === "x" ? (value < 0 ? "left" : "right") : value < 0 ? "up" : "down";
    return {
      onPointerDown: () => {
        input.current[axis] = value;
        input.current.pressed.add(dir);
      },
      onPointerUp: () => {
        input.current[axis] = 0;
      },
      onPointerLeave: () => {
        input.current[axis] = 0;
      },
    };
  };

  if (kind === "none") return null;
  return (
    <div className={`pg-dpad pg-dpad--${kind}`} aria-hidden="true">
      {kind === "dpad" && (
        <button type="button" className="pg-dpad__btn pg-dpad__up" {...hold("y", -1)}>
          ▲
        </button>
      )}
      <button type="button" className="pg-dpad__btn pg-dpad__left" {...hold("x", -1)}>
        ◀
      </button>
      <button
        type="button"
        className="pg-dpad__btn pg-dpad__fire"
        onPointerDown={() => {
          input.current.fire = true;
        }}
      >
        ●
      </button>
      <button type="button" className="pg-dpad__btn pg-dpad__right" {...hold("x", 1)}>
        ▶
      </button>
      {kind === "dpad" && (
        <button type="button" className="pg-dpad__btn pg-dpad__down" {...hold("y", 1)}>
          ▼
        </button>
      )}
    </div>
  );
}
