import type { InputState } from "../engine/input";
import type { Painter } from "./painter.ts";

export type Sfx = "move" | "good" | "bad" | "jump" | "over" | "big" | "do" | "re" | "mi" | "so";

/** What a running cartridge can ask of the cabinet. */
export type Cabinet = {
  /** Said to screen readers, and shown under the screen. */
  say: (message: string) => void;
  sfx: (name: Sfx) => void;
  /** Ends the run; the cabinet shows the score and keeps the best one. */
  over: (score: number, message: string) => void;
  random: () => number;
};

export type Run = {
  tick: (dt: number, input: InputState) => void;
  draw: (p: Painter) => void;
  /** The screen was tapped or clicked here, in its own pixels. Usually turned
   *  into the key press that does the same. */
  tap?: (x: number, y: number, input: InputState) => void;
};

export type Cartridge = {
  id: string;
  title: string;
  /** The app it is about, as its slug in content/projects. */
  project?: string;
  blurb: string;
  controls: string;
  /** Two or three short lines for the title screen (39 characters at most). */
  howTo: string[];
  touch: "slider" | "stick" | "tap";
  /** What Space does, for the big button on a touch screen. */
  fire?: string;
  unit?: string;
  /** The label's colour, as r, g, b. */
  rgb: string;
  start: (cab: Cabinet) => Run;
};

export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
export const pick = <T>(list: readonly T[], random: () => number): T =>
  list[Math.min(list.length - 1, Math.floor(random() * list.length))] as T;
