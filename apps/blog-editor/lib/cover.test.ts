import assert from "node:assert/strict";
import { test } from "node:test";
import { deflateSync } from "node:zlib";
import {
  type Cover,
  DEFAULT_COVER,
  FRAMES,
  fitTitle,
  LAYOUTS,
  readCover,
  recipeOf,
  renderCover,
  STYLES,
  withRecipe,
} from "./cover.ts";
import { findIcons, ICON_GROUPS, ICONS } from "./cover-icons.ts";
import { PRESETS, suggest, surprise } from "./cover-presets.ts";
import { PALETTES, SCENES } from "./cover-scenes.ts";

const sound = (svg: string, what: string) => {
  assert.ok(svg.startsWith("<svg") && svg.endsWith("</svg>"), what);
  assert.doesNotMatch(svg, /NaN|undefined|Infinity|null/, what);
};

test("every icon has its own id and a drawable path", () => {
  const all = ICON_GROUPS.flatMap((g) => g.icons);
  assert.equal(all.length, ICONS.size);
  for (const i of all) assert.match(i.d, /^M[-\d.a-zA-Z ,]+$/, i.id);
});

test("everything on offer draws", () => {
  const icons = ["cloud", "server", "bug", "star", "map"];
  for (const s of SCENES) sound(renderCover({ ...DEFAULT_COVER, scene: s.id }), s.id);
  for (const p of PALETTES) sound(renderCover({ ...DEFAULT_COVER, palette: p.id }), p.id);
  for (const f of FRAMES) sound(renderCover({ ...DEFAULT_COVER, frame: f.id }), f.id);
  for (const l of LAYOUTS)
    for (const s of STYLES)
      for (let k = 0; k <= icons.length; k++)
        for (const title of ["", "A title"]) {
          const cover = { layout: l.id, style: s.id, icons: icons.slice(0, k), title };
          sound(renderCover({ ...DEFAULT_COVER, ...cover }), JSON.stringify(cover));
        }
});

test("the same cover always draws the same, and a new seed doesn't", () => {
  const c: Cover = { ...DEFAULT_COVER, scene: "network" };
  assert.equal(renderCover(c), renderCover(c));
  assert.notEqual(renderCover(c), renderCover({ ...c, seed: 8 }));
});

test("presets only use things that exist", () => {
  assert.equal(new Set(PRESETS.map((p) => p.name)).size, PRESETS.length);
  for (const p of PRESETS) {
    const max = LAYOUTS.find((l) => l.id === p.cover.layout)?.max ?? 0;
    assert.equal(p.cover.icons.length > 0, max > 0, p.name);
    assert.ok(p.cover.icons.length <= max, `${p.name} hides an icon`);
  }
});

test("presets that suit the post come first", () => {
  const { best, all } = suggest({
    title: "What a doubled hosting bill taught me",
    tags: "hosting, vercel, cloudflare, side-project, fly.io",
    description: "What I learned moving from Vercel to Fly.io.",
  });
  assert.equal(best[0]?.name, "Hosting costs");
  assert.ok(best.some((p) => p.name === "Migration"));
  assert.equal(all.length, PRESETS.length);
  assert.deepEqual(suggest({ title: "", tags: "", description: "" }).best, []);
});

test("a surprise keeps the words and is always valid", () => {
  for (let seed = 0; seed < 200; seed++) {
    const c = surprise({ ...DEFAULT_COVER, title: "Mine" }, seed);
    assert.equal(c.title, "Mine");
    assert.deepEqual(readCover(c), c);
    assert.ok(c.icons.length);
  }
});

test("anything read in comes out safe", () => {
  assert.deepEqual(readCover(null), DEFAULT_COVER);
  const c = readCover({
    scene: "x",
    icons: ["bug", "bug", "nope", 3],
    size: 99,
    seed: -4,
    title: 5,
  });
  assert.equal(c.scene, DEFAULT_COVER.scene);
  assert.deepEqual(c.icons, ["bug"]);
  assert.equal(c.size, 1.4);
  assert.equal(c.seed, 0);
  assert.equal(c.title, "");
  assert.doesNotMatch(renderCover({ ...DEFAULT_COVER, title: "<script>&" }), /<script>/);
});

test("titles of any length fit", () => {
  for (const t of [
    "Hi",
    "What a doubled hosting bill taught me",
    "word ".repeat(24),
    "x".repeat(120),
  ]) {
    const { size, lines } = fitTitle(t.trim(), 560, 400);
    assert.ok(lines.length * size * 0.88 <= 400, t);
    for (const l of lines) assert.ok(l.length * size * 0.4 <= 560, l);
  }
});

test("icons are found by what they're for", () => {
  const names = (s: string) => findIcons(s).flatMap((g) => g.icons.map((i) => i.id));
  assert.ok(names("hosting").includes("cloud"));
  assert.ok(names("hiking").includes("boot"));
  assert.deepEqual(names("zzz"), []);
  assert.equal(names("  ").length, ICONS.size);
});

test("a PNG or JPEG carries its recipe, and other files are left alone", () => {
  const chunk = (kind: string, data: Uint8Array) => {
    const b = Buffer.alloc(12 + data.length);
    b.writeUInt32BE(data.length, 0);
    b.write(kind, 4, "latin1");
    b.set(data, 8);
    return b;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(1, 0);
  head.writeUInt32BE(1, 4);
  head[8] = 8;
  const png = new Uint8Array(
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk("IHDR", head),
      chunk("IDAT", deflateSync(Buffer.from([0, 0]))),
      chunk("IEND", new Uint8Array()),
    ])
  );
  assert.equal(recipeOf(png), null);
  const cover: Cover = { ...DEFAULT_COVER, title: "Café · £40 “quoted”", icons: ["coins", "bug"] };
  const made = withRecipe(png, cover);
  assert.deepEqual(recipeOf(made), cover);
  const jpeg = new Uint8Array([
    0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 2, 0xff, 0xda, 0, 2, 9, 0xff, 0xd9,
  ]);
  assert.equal(recipeOf(jpeg), null);
  assert.deepEqual(recipeOf(withRecipe(jpeg, cover)), cover);
  const other = new Uint8Array(50).fill(7);
  assert.equal(withRecipe(other, cover), other);
  assert.equal(recipeOf(other), null);
  assert.equal(recipeOf(made.subarray(0, 60)), null);
});
