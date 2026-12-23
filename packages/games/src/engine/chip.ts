import type { Sfx } from "../arcade/cartridge.ts";

/** [frequency, seconds] pairs, played one after another on a square wave. */
const TUNES: Record<Sfx, [number, number][]> = {
  move: [[330, 0.03]],
  jump: [
    [240, 0.03],
    [360, 0.05],
  ],
  good: [
    [660, 0.05],
    [880, 0.08],
  ],
  bad: [
    [180, 0.09],
    [120, 0.14],
  ],
  big: [
    [523, 0.06],
    [659, 0.06],
    [784, 0.06],
    [1047, 0.14],
  ],
  over: [
    [392, 0.12],
    [330, 0.12],
    [262, 0.12],
    [196, 0.3],
  ],
  do: [[262, 0.26]],
  re: [[330, 0.26]],
  mi: [[392, 0.26]],
  so: [[523, 0.26]],
};

let ctx: AudioContext | null = null;

export function playSfx(name: Sfx) {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    let at = ctx.currentTime;
    for (const [hz, len] of TUNES[name]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.04, at);
      gain.gain.exponentialRampToValueAtTime(0.0005, at + len);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + len);
      at += len;
    }
  } catch {
    /* no audio device: the games play fine without it */
  }
}
