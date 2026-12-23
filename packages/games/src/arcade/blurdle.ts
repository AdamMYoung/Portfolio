import { ART, type ArtName, PAL } from "./art.ts";
import { type Cartridge, pick } from "./cartridge.ts";
import { H, type Sprite, W } from "./painter.ts";

const PICTURES: { art: ArtName; name: string }[] = [
  { art: "mushroom", name: "mushroom" },
  { art: "rocket", name: "rocket" },
  { art: "cat", name: "cat" },
  { art: "boat", name: "boat" },
  { art: "pizza", name: "pizza" },
  { art: "cactus", name: "cactus" },
  { art: "duck", name: "duck" },
  { art: "tent", name: "tent" },
  { art: "ghost", name: "ghost" },
  { art: "heart", name: "heart" },
  { art: "flower", name: "flower" },
  { art: "snail", name: "snail" },
  { art: "mug", name: "mug" },
  { art: "camera", name: "camera" },
  { art: "mountain", name: "mountain" },
  { art: "car", name: "car" },
];
/** Block size at each try: five looks, the last one sharp. */
export const BLOCKS = [6, 4, 3, 2, 1] as const;
const ROUNDS = 6;
const CHOICES = 6;
const BACK = "#241640";
const CELL = 6;

const rgbOf = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));

/** The picture as `block`-sized squares, each the average of what it covers. */
export function mosaic(s: Sprite, block: number): string[][] {
  const n = s.length;
  const out: string[][] = [];
  for (let by = 0; by < n; by += block) {
    const row: string[] = [];
    for (let bx = 0; bx < n; bx += block) {
      const sum = [0, 0, 0];
      for (let y = by; y < by + block; y++)
        for (let x = bx; x < bx + block; x++)
          rgbOf(PAL[s[y]?.[x] ?? "."] ?? BACK).forEach((v, i) => {
            sum[i] = (sum[i] ?? 0) + v;
          });
      row.push(
        `#${sum
          .map((v) =>
            Math.round(v / (block * block))
              .toString(16)
              .padStart(2, "0")
          )
          .join("")}`
      );
    }
    out.push(row);
  }
  return out;
}

export function shuffled<T>(list: readonly T[], random: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(random() * (i + 1)));
    [a[i], a[j]] = [a[j] as T, a[i] as T];
  }
  return a;
}

/** Where each choice sits on the screen. */
const spot = (i: number) => ({ x: i % 2 ? 84 : 6, y: 94 + Math.floor(i / 2) * 16 });

export const blurdle8: Cartridge = {
  id: "blurdle-8",
  title: "Blurdle 8-Bit",
  project: "blurdle",
  blurb: "Guess the picture. Every miss sharpens it.",
  controls: "Arrow keys to choose · Space to guess · P to pause",
  howTo: ["guess the blurred picture", "each miss sharpens it", "fewer looks, more points"],
  touch: "tap",
  rgb: "255, 92, 200",
  start(cab) {
    const deck = shuffled(PICTURES, cab.random).slice(0, ROUNDS);
    let round = 0;
    let misses = 0;
    let score = 0;
    let at = 0;
    let struck = new Set<string>();
    let reveal = 0;
    let verdict = "";
    let options: string[] = [];

    const answer = () => deck[Math.min(round, ROUNDS - 1)] as (typeof PICTURES)[number];
    const deal = () => {
      misses = 0;
      at = 0;
      struck = new Set();
      const others = shuffled(
        PICTURES.filter((q) => q !== answer()),
        cab.random
      ).slice(0, CHOICES - 1);
      options = shuffled([answer(), ...others], cab.random).map((q) => q.name);
      cab.say(`Picture ${round + 1} of ${ROUNDS}. ${options.join(", ")}`);
    };
    deal();

    return {
      tick(dt, input) {
        if (reveal > 0) {
          reveal -= dt;
          if (reveal > 0) return;
          round++;
          if (round >= ROUNDS)
            cab.over(score, score >= ROUNDS * 4 ? "Eyes like a hawk" : "It'll be clearer tomorrow");
          else deal();
          return;
        }
        const was = at;
        if (input.pressed.has("left") || input.pressed.has("right")) at ^= 1;
        if (input.pressed.has("down")) at = (at + 2) % CHOICES;
        if (input.pressed.has("up")) at = (at + CHOICES - 2) % CHOICES;
        const name = options[at] as string;
        if (at !== was) {
          cab.sfx("move");
          cab.say(name);
        }
        if (!input.fire || struck.has(name)) return;
        if (name === answer().name) {
          const won = BLOCKS.length - misses;
          score += won;
          verdict = `${pick(["yes!", "got it!", "sharp!"], cab.random)} +${won}`;
          reveal = 1.5;
          cab.sfx("big");
          cab.say(`Yes, it's the ${name}. Score ${score}`);
          return;
        }
        struck.add(name);
        misses++;
        cab.sfx("bad");
        if (misses >= BLOCKS.length) {
          verdict = `it was the ${answer().name}`;
          reveal = 1.9;
          cab.say(`No more looks. It was the ${answer().name}`);
        } else cab.say(`Not the ${name}. A bit sharper now`);
      },
      tap(x, y, input) {
        const i = options.findIndex((_, i) => {
          const o = spot(i);
          return x >= o.x - 2 && x < o.x + 72 && y >= o.y - 1 && y < o.y + 15;
        });
        if (i < 0 || reveal > 0) return;
        at = i;
        input.fire = true;
      },
      draw(p) {
        p.rect(0, 0, W, H, "#170c30");
        const size = 12 * CELL;
        const x0 = (W - size) / 2;
        const block = reveal > 0 ? 1 : (BLOCKS[misses] ?? 1);
        p.rect(x0 - 3, 12, size + 6, size + 6, "#ff5cc8");
        p.rect(x0 - 2, 13, size + 4, size + 4, "#0b0420");
        mosaic(ART[answer().art], block).forEach((row, j) => {
          row.forEach((c, i) => {
            const px = block * CELL;
            p.rect(x0 + i * px, 15 + j * px, px, px, c);
          });
        });
        BLOCKS.forEach((_, i) => {
          p.rect(x0 + size + 8, 16 + i * 8, 5, 5, i < misses ? "#ff5470" : "#5eea8d");
        });
        if (reveal > 0) p.text(verdict, W / 2, 110, "#ffce54", "center");
        else
          options.forEach((o, i) => {
            const { x: ox, y: oy } = spot(i);
            const gone = struck.has(o);
            p.rect(ox, oy, 70, 13, i === at ? "#ff5cc8" : "#2f1d56");
            p.text(
              o,
              ox + 35,
              oy + 4,
              gone ? "#6b5a94" : i === at ? "#170c30" : "#fff6e4",
              "center"
            );
            if (gone) p.rect(ox + 8, oy + 6, 54, 1, "#6b5a94");
          });
        p.rect(0, 0, W, 9, "#0b0420");
        p.text(String(score), 3, 2, "#ff8fd0");
        p.text(`${Math.min(ROUNDS, round + 1)}/${ROUNDS}`, W - 3, 2, "#fff6e4", "right");
      },
    };
  },
};
