import { ART, PAL } from "./art.ts";
import { type Cartridge, clamp, pick } from "./cartridge.ts";
import { H, type Sprite, W } from "./painter.ts";

export const ROLL = 12;
const FW = 38;
const FH = 28;
/** The horizon. */
const LAND = 104;

type Kind = {
  name: string;
  art: Sprite;
  alt?: Sprite;
  worth: number;
  speed: number;
  y: [number, number];
};
const KINDS: Kind[] = [
  { name: "gull", art: ART.gull, alt: ART.gull2, worth: 50, speed: 30, y: [26, 80] },
  { name: "gull", art: ART.gull, alt: ART.gull2, worth: 50, speed: 40, y: [26, 80] },
  { name: "deer", art: ART.deer, worth: 80, speed: 20, y: [LAND + 4, LAND + 18] },
  { name: "balloon", art: ART.balloon, worth: 60, speed: 11, y: [24, 60] },
  { name: "shooting star", art: ART.star, worth: 150, speed: 105, y: [18, 46] },
];
type Subject = { kind: Kind; x: number; y: number; dir: 1 | -1; t: number };

/** 0 to 1: how well a subject sits in the frame. Dead centre is perfect; more
 *  than half out of it isn't a photo of it. */
export function framing(dx: number, dy: number): number {
  const off = Math.max(Math.abs(dx) / (FW / 2), Math.abs(dy) / (FH / 2));
  return off >= 1 ? 0 : 1 - off * off * 0.8;
}

export const goldenHour: Cartridge = {
  id: "golden-hour",
  title: "Golden Hour",
  project: "photography",
  blurb: "Twelve frames, fading light. Make them count.",
  controls: "Arrow keys to frame · Space for the shutter · P to pause",
  howTo: [
    "twelve frames on the roll",
    "centre the subject, press space",
    "rarer things are worth more",
  ],
  touch: "stick",
  fire: "Snap",
  rgb: "45, 226, 230",
  start(cab) {
    let x = W / 2;
    let y = 62;
    let left = ROLL;
    let score = 0;
    let wait = 0;
    let shutter = 0;
    let caption = "";
    let shown = 0;
    let ending = 0;
    let subjects: Subject[] = [];

    return {
      tick(dt, input) {
        shutter = Math.max(0, shutter - dt);
        shown = Math.max(0, shown - dt);
        if (left === 0) {
          ending -= dt;
          if (ending <= 0)
            cab.over(score, score >= 700 ? "Hang those in the gallery" : "The light goes fast");
          return;
        }
        x = clamp(x + input.x * 84 * dt, FW / 2, W - FW / 2);
        y = clamp(y + input.y * 84 * dt, 10 + FH / 2, H - 4 - FH / 2);
        wait -= dt;
        if (wait <= 0 && subjects.length < 4) {
          const kind =
            cab.random() < 0.08 ? (KINDS[4] as Kind) : pick(KINDS.slice(0, 4), cab.random);
          const dir = cab.random() < 0.5 ? 1 : -1;
          subjects.push({
            kind,
            dir,
            x: dir > 0 ? -8 : W + 8,
            y: kind.y[0] + cab.random() * (kind.y[1] - kind.y[0]),
            t: cab.random() * 6,
          });
          wait = 0.7 + cab.random() * 1.1;
        }
        for (const s of subjects) {
          s.t += dt;
          s.x += s.dir * s.kind.speed * dt;
          if (s.kind.name === "shooting star") s.y += 24 * dt;
        }
        subjects = subjects.filter((s) => s.x > -14 && s.x < W + 14);

        if (input.fire && shutter === 0) {
          left--;
          shutter = 0.28;
          shown = 1.4;
          let got = 0;
          let names: string[] = [];
          for (const s of subjects) {
            const f = framing(s.x - x, s.y - y);
            if (f > 0) {
              got += Math.round(f * s.kind.worth);
              names.push(s.kind.name);
            }
          }
          if (names.length > 1) got = Math.round(got * 1.5);
          names = [...new Set(names)];
          score += got;
          caption = got ? `${names.join(" + ")} +${got}` : "nice sky";
          cab.sfx(got >= 60 ? "big" : got ? "good" : "move");
          cab.say(`${caption}. ${left} ${left === 1 ? "frame" : "frames"} left`);
          if (left === 0) ending = 1.4;
        }
      },
      draw(p) {
        // The sky cools as the roll runs out.
        const late = clamp((ROLL - left) / ROLL, 0, 1);
        const skies = [
          ["#ffce54", "#ff9a4d", "#ff5470", "#a3274e", "#5b2a86"],
          ["#ff9a4d", "#ff5470", "#a3274e", "#5b2a86", "#2b2266"],
          ["#ff5470", "#a3274e", "#5b2a86", "#2b2266", "#120a33"],
        ];
        const sky = skies[Math.min(2, Math.floor(late * 3))] as string[];
        sky.forEach((c, i) => {
          p.rect(0, LAND - (i + 1) * 20, W, 20, c);
          for (let k = 0; k < W; k += 4) p.rect(k + (i % 2) * 2, LAND - (i + 1) * 20 - 1, 2, 1, c);
        });
        const sun = 74 + late * 26;
        for (let r = -11; r <= 11; r++) {
          const half = Math.round(Math.sqrt(121 - r * r));
          if (sun + r < LAND && !(r > 2 && r % 3 === 0))
            p.rect(80 - half, sun + r, half * 2, 1, "#fff6e4");
        }
        for (let i = 0; i < 8; i++) {
          const h = 10 + ((i * 29) % 19);
          for (let j = 0; j < h; j += 2)
            p.rect(i * 23 - 12 + j, LAND - j - 2, 40 - j * 2, 2, "#3a1a4a");
        }
        p.rect(0, LAND, W, H - LAND, "#1c1030");
        for (let i = 0; i < 22; i++)
          p.rect((i * 31) % W, LAND + 5 + ((i * 13) % 34), 3, 1, "#33204e");
        for (const s of subjects) {
          const art = s.kind.alt && Math.floor(s.t * 5) % 2 ? s.kind.alt : s.kind.art;
          p.sprite(art, s.x - (art[0]?.length ?? 8) / 2, s.y - art.length / 2, PAL, s.dir < 0);
        }
        const fx = Math.round(x - FW / 2);
        const fy = Math.round(y - FH / 2);
        const c = shutter > 0 ? "#ff5470" : "#fff6e4";
        for (const [cx, cy, sx, sy] of [
          [fx, fy, 1, 1],
          [fx + FW, fy, -1, 1],
          [fx, fy + FH, 1, -1],
          [fx + FW, fy + FH, -1, -1],
        ] as const) {
          p.rect(sx > 0 ? cx : cx - 8, sy > 0 ? cy : cy - 1, 8, 1, c);
          p.rect(sx > 0 ? cx : cx - 1, sy > 0 ? cy : cy - 8, 1, 8, c);
        }
        p.rect(x - 2, y, 4, 1, c);
        p.rect(x, y - 2, 1, 4, c);
        // The shutter: two blades closing on the frame, never a flash.
        if (shutter > 0.12) {
          const blade = Math.round((FH / 2) * ((shutter - 0.12) / 0.16));
          p.rect(fx, fy, FW, blade, "#0b0420");
          p.rect(fx, fy + FH - blade, FW, blade, "#0b0420");
        }
        p.rect(0, 0, W, 9, "#0b0420");
        p.text(String(score), 3, 2, "#2de2e6");
        for (let i = 0; i < ROLL; i++)
          p.rect(W - 5 - i * 5, 3, 3, 3, i < left ? "#ffce54" : "#33204e");
        if (shown > 0) {
          p.rect(0, H - 11, W, 11, "#0b0420");
          p.text(caption, W / 2, H - 8, "#fff6e4", "center");
        }
      },
    };
  },
};
