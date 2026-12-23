import { ART, PAL } from "./art.ts";
import { type Cartridge, pick, type Sfx } from "./cartridge.ts";
import { H, W } from "./painter.ts";

const PADS = [
  { dir: "up", name: "morning", x: 62, y: 24, lit: "#ffce54", dim: "#5f4a24", sfx: "do" },
  { dir: "right", name: "noon", x: 100, y: 58, lit: "#ff8fd0", dim: "#5c2f4c", sfx: "re" },
  { dir: "down", name: "evening", x: 62, y: 92, lit: "#4aa8ff", dim: "#1f3a63", sfx: "mi" },
  { dir: "left", name: "night", x: 24, y: 58, lit: "#a56bff", dim: "#3a2566", sfx: "so" },
] as const satisfies readonly { dir: string; name: string; sfx: Sfx; [k: string]: unknown }[];

const SIZE = 34;
const TRIES = 3;

export const patterns: Cartridge = {
  id: "patterns",
  title: "Patterns",
  project: "chronicle",
  blurb: "Watch the day, repeat the day. No clock, no rush.",
  controls: "Repeat the pattern with the arrow keys · Space plays it again · P to pause",
  howTo: ["watch the pattern, repeat it", "space: see it again", "no timer. take a breath"],
  touch: "tap",
  fire: "Again",
  rgb: "178, 140, 255",
  start(cab) {
    const order: number[] = [];
    let step = 0; // how much of it has been repeated
    let showing = 0; // which one is being shown
    let mode: "show" | "listen" | "pause" = "pause";
    let timer = 0.7;
    let lit = -1;
    let glow = 0;
    let slips = 0;
    let message = "watch";

    const replay = (after: number, text: string) => {
      mode = "pause";
      timer = after;
      showing = 0;
      step = 0;
      lit = -1;
      message = text;
    };
    const extend = () => order.push(Math.floor(cab.random() * 4) % 4);
    extend();

    return {
      tick(dt, input) {
        glow = Math.max(0, glow - dt);
        timer -= dt;
        if (mode === "pause") {
          if (timer <= 0) {
            mode = "show";
            timer = 0;
            message = "watch";
          }
          return;
        }
        if (mode === "show") {
          if (timer > 0) return;
          const at = order[showing];
          if (at === undefined) {
            mode = "listen";
            message = "your turn";
            cab.say(`Your turn: ${order.length} to repeat`);
            return;
          }
          lit = at;
          glow = 0.38;
          timer = 0.56;
          showing++;
          const pad = PADS[at];
          if (pad) {
            cab.sfx(pad.sfx);
            cab.say(pad.name);
          }
          return;
        }
        if (input.fire) return replay(0.3, "once more");
        const hit = PADS.findIndex((q) => input.pressed.has(q.dir));
        if (hit < 0) return;
        lit = hit;
        glow = 0.25;
        if (hit !== order[step]) {
          slips++;
          cab.sfx("bad");
          if (slips >= TRIES) {
            cab.over(order.length - 1, "That was a good place to rest");
            return;
          }
          cab.say("Not quite. Here it is again");
          return replay(1, "not quite. again");
        }
        cab.sfx(PADS[hit]?.sfx ?? "do");
        step++;
        if (step === order.length) {
          extend();
          replay(0.9, pick(["lovely", "that's it", "noted", "pattern found"], cab.random));
        }
      },
      tap(x, y, input) {
        const q = PADS.find((q) => x >= q.x && x < q.x + SIZE && y >= q.y && y < q.y + SIZE);
        if (q) input.pressed.add(q.dir);
      },
      draw(p) {
        p.rect(0, 0, W, H, "#150c2c");
        for (let y = 14; y < H; y += 8) p.rect(0, y, W, 1, "#1f1440");
        p.rect(12, 9, 1, H, "#5c2f4c");
        PADS.forEach((q, i) => {
          const on = lit === i && glow > 0;
          p.rect(q.x, q.y, SIZE, SIZE, on ? q.lit : q.dim);
          p.rect(q.x, q.y + SIZE - 2, SIZE, 2, "#0b0420");
          p.rect(q.x + SIZE - 2, q.y, 2, SIZE, "#0b0420");
          const ink = on ? "#1a1026" : q.lit;
          const cx = q.x + SIZE / 2 - 1;
          const cy = q.y + SIZE / 2 - 1;
          if (i === 0) {
            p.rect(cx - 5, cy, 10, 4, ink);
            p.rect(cx - 3, cy - 3, 6, 3, ink);
            p.rect(cx - 9, cy + 5, 18, 1, ink);
          } else if (i === 1) {
            p.rect(cx - 4, cy - 4, 8, 8, ink);
            for (const [dx, dy] of [
              [-1, -8],
              [-1, 6],
              [-8, -1],
              [6, -1],
            ] as const)
              p.rect(cx + dx, cy + dy, 2, 2, ink);
          } else if (i === 2) {
            p.rect(cx - 9, cy + 1, 18, 1, ink);
            p.rect(cx - 4, cy - 3, 8, 4, ink);
            for (let k = 0; k < 3; k++) p.rect(cx - 6 + k * 2, cy + 4 + k * 2, 12 - k * 4, 1, ink);
          } else {
            p.rect(cx - 4, cy - 6, 5, 12, ink);
            p.rect(cx - 6, cy - 4, 4, 8, ink);
            p.rect(cx + 1, cy + 3, 4, 2, ink);
            p.rect(cx + 1, cy - 5, 4, 2, ink);
          }
        });
        p.sprite(ART.diary, W / 2 - 7, 69, PAL);
        p.rect(0, 0, W, 9, "#0b0420");
        p.text(`day ${order.length}`, 3, 2, "#b28cff");
        p.text("♥".repeat(TRIES - slips), W - 3, 2, "#ff8fd0", "right");
        p.text(message, W / 2, H - 9, "#fff6e4", "center");
      },
    };
  },
};
