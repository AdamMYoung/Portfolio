import assert from "node:assert/strict";
import { test } from "node:test";
import type { InputState } from "../engine/input";
import { ART, PAL } from "./art.ts";
import { BLOCKS, mosaic, shuffled } from "./blurdle.ts";
import type { Cartridge } from "./cartridge.ts";
import { CARTS, HIDDEN_CART } from "./carts.ts";
import { framing } from "./golden-hour.ts";
import { type Painter, textWidth, W } from "./painter.ts";
import { PEAKS } from "./peak-bagger.ts";

const ALL = [...CARTS, HIDDEN_CART];

/** Repeatable randomness. */
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const idle = (): InputState => ({ x: 0, y: 0, fire: false, pressed: new Set() });

/** Plays a cartridge headlessly; `play` works the controls each frame. */
function playthrough(cart: Cartridge, seconds: number, play: (i: InputState, t: number) => void) {
  let ended: { score: number; message: string } | null = null;
  const said: string[] = [];
  const run = cart.start({
    say: (m) => said.push(m),
    sfx: () => {},
    random: seeded(7),
    over: (score, message) => {
      ended ??= { score, message };
    },
  });
  const texts: string[] = [];
  const finite = (...n: number[]) => assert.ok(n.every(Number.isFinite), `${cart.id}: ${n}`);
  const stub: Painter = {
    rect: (x, y, w, h, c) => {
      finite(x, y, w, h);
      assert.match(c, /^#[0-9a-f]{6}$/);
    },
    sprite: (_s, x, y) => finite(x, y),
    text: (t, x, y) => {
      finite(x, y);
      texts.push(t);
    },
  };
  for (let t = 0; t < seconds && !ended; t += 1 / 30) {
    const i = idle();
    play(i, t);
    run.tick(1 / 30, i);
    run.draw(stub);
  }
  return { ended: ended as { score: number; message: string } | null, said, texts };
}

test("sprites are rectangular and only use palette colours", () => {
  for (const [name, rows] of Object.entries(ART)) {
    assert.equal(new Set(rows.map((r) => r.length)).size, 1, name);
    for (const ch of rows.join("")) assert.ok(ch === "." || PAL[ch], `${name}: ${ch}`);
  }
});

test("title-screen text fits the screen", () => {
  assert.equal(new Set(ALL.map((c) => c.id)).size, ALL.length);
  for (const c of ALL)
    for (const line of c.howTo) assert.ok(textWidth(line) <= W - 4, `${c.id}: ${line}`);
});

test("every cartridge survives a minute of button mashing", () => {
  for (const cart of ALL) {
    const noise = seeded(99);
    const { ended } = playthrough(cart, 60, (i) => {
      i.x = Math.round(noise() * 2 - 1);
      i.y = Math.round(noise() * 2 - 1);
      i.fire = noise() < 0.1;
      if (noise() < 0.2)
        i.pressed.add(["up", "down", "left", "right"][Math.floor(noise() * 4)] ?? "up");
    });
    if (ended) {
      assert.ok(Number.isInteger(ended.score) && ended.score >= 0, cart.id);
      assert.ok(textWidth(ended.message) <= W - 28, `${cart.id}: ${ended.message}`);
    }
  }
});

test("doing nothing ends the games you can fall out of", () => {
  for (const id of ["stall-keeper", "night-drive"]) {
    const cart = ALL.find((c) => c.id === id) as Cartridge;
    assert.ok(playthrough(cart, 120, () => {}).ended, id);
  }
});

test("Golden Hour ends when the roll does", () => {
  const cart = ALL.find((c) => c.id === "golden-hour") as Cartridge;
  let n = 0;
  const { ended, said } = playthrough(cart, 60, (i) => {
    i.fire = n++ % 15 === 0;
  });
  assert.ok(ended);
  assert.equal(said.length, 12);
  assert.equal(framing(0, 0), 1);
  assert.equal(framing(40, 0), 0);
  assert.ok(framing(5, 0) > framing(12, 0));
});

test("Patterns can be followed from what it says aloud", () => {
  const cart = ALL.find((c) => c.id === "patterns") as Cartridge;
  const DIR: Record<string, string> = {
    morning: "up",
    noon: "right",
    evening: "down",
    night: "left",
  };
  // Hear each round, then play it back one key every tenth of a second.
  const heard: string[] = [];
  let queue: string[] = [];
  let frame = 0;
  let longest = 0;
  const run = cart.start({
    say: (m) => {
      if (DIR[m]) heard.push(DIR[m]);
      else if (m.startsWith("Your turn")) {
        queue = heard.splice(0);
        longest = Math.max(longest, queue.length);
      } else assert.fail(m);
    },
    sfx: () => {},
    random: seeded(3),
    over: () => assert.fail("no mistakes were made"),
  });
  for (let t = 0; t < 40; t += 1 / 30) {
    const i = idle();
    if (queue.length && frame++ % 3 === 0) i.pressed.add(queue.shift() as string);
    run.tick(1 / 30, i);
  }
  assert.ok(longest >= 6, `got to ${longest}`);
});

test("Blurdle: five looks, sharper each time, and the last is the picture", () => {
  assert.equal(BLOCKS.length, 5);
  for (const b of BLOCKS) assert.equal(mosaic(ART.cat, b).length, 12 / b);
  assert.equal(mosaic(ART.heart, 1)[1]?.[2], PAL.r);
  assert.deepEqual(shuffled([1, 2, 3, 4], seeded(5)).sort(), [1, 2, 3, 4]);
});

test("Peak Bagger's summits go up", () => {
  for (const [i, p] of PEAKS.entries()) assert.ok(p.m > (PEAKS[i - 1]?.m ?? 0));
});

test("tapping the screen plays Patterns and Blurdle, and every button has a name", () => {
  for (const c of ALL) assert.ok(c.touch === "tap" || c.fire, c.id);
  const cab = { say: () => {}, sfx: () => {}, over: () => {}, random: seeded(3) };
  const start = (id: string) => (ALL.find((c) => c.id === id) as Cartridge).start(cab);
  const hits = idle();
  start("patterns").tap?.(79, 40, hits);
  assert.deepEqual([...hits.pressed], ["up"]);
  start("patterns").tap?.(2, 2, hits);
  assert.equal(hits.pressed.size, 1);
  const guess = idle();
  const blurdle = start("blurdle-8");
  blurdle.tap?.(80, 40, guess);
  assert.equal(guess.fire, false);
  blurdle.tap?.(120, 100, guess);
  assert.equal(guess.fire, true);
});
