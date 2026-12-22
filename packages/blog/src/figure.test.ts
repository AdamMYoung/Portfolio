import assert from "node:assert/strict";
import { test } from "node:test";
import {
  type Arrow,
  arrowShape,
  type Figure,
  formatNumber,
  parseFigure,
  readFigure,
  renderFigure,
  serializeFigure,
  ticks,
} from "./figure.ts";
import { readingTime, renderMarkdown } from "./markdown.ts";

const read = (v: unknown) => readFigure(v) as Figure;

test("bad data is repaired or refused, never drawn as NaN", () => {
  assert.equal(parseFigure("{ nope"), null);
  assert.equal(parseFigure('{"blocks": 3}'), null);
  const f = read({
    height: "huge",
    blocks: [
      { kind: "bar", w: "x", labels: ["a", "b"], series: [{ values: [1, "z"] }] },
      { kind: "bar", labels: [], series: [] },
      { kind: "line", labels: ["one"], series: [{ values: [5] }] },
      { kind: "line", labels: ["a", "b"], series: [{ values: [0, 0] }] },
      { kind: "donut", labels: ["a"], series: [{ values: [0] }] },
      { kind: "progress", labels: ["a"], series: [] },
      { kind: "teapot" },
      { kind: "arrow", from: "gone", to: "gone" },
    ],
  });
  assert.equal(f.blocks.length, 7);
  assert.equal(new Set(f.blocks.map((b) => b.id)).size, 7);
  assert.doesNotMatch(renderFigure(f), /NaN|Infinity|undefined/);
});

test("text is escaped and images stay on this site", () => {
  const html = renderFigure(
    read({
      caption: "<script>alert(1)</script>",
      blocks: [
        { kind: "box", label: '"><img onerror=x>' },
        { kind: "image", src: "https://evil.example/x.png" },
        { kind: "image", src: "/blog/a/../../x.png" },
        { kind: "image", src: "/blog/a/ok.png" },
        { kind: "box", color: "red;background:url(x)" },
      ],
    })
  );
  assert.doesNotMatch(html, /<script|<img|evil|\.\.|url\(/);
  assert.match(html, /href="\/blog\/a\/ok\.png"/);
});

test("saving leaves defaults out and loses nothing", () => {
  const f = read({ height: 300, blocks: [{ kind: "box", x: 10, y: 20, label: "Hi", delay: 1 }] });
  const s = serializeFigure(f);
  assert.doesNotMatch(s, /"loop"|"fill"/);
  assert.deepEqual(parseFigure(s), f);
});

test("arrows meet the edge of what they point at, and vanish when it overlaps", () => {
  const f = read({
    blocks: [
      { kind: "box", id: "a", x: 0, y: 0, w: 100, h: 50 },
      { kind: "box", id: "b", x: 200, y: 0, w: 100, h: 50 },
      { kind: "arrow", id: "x", from: "a", to: "b" },
    ],
  });
  const g = arrowShape(f, f.blocks[2] as Arrow);
  assert.deepEqual(
    [g?.start, g?.end],
    [
      { x: 105, y: 25 },
      { x: 195, y: 25 },
    ]
  );
  for (const route of ["straight", "elbow", "curve"] as const) {
    const near = { ...f, blocks: f.blocks.map((b) => (b.id === "b" ? { ...b, x: 50 } : b)) };
    assert.equal(arrowShape(near, { ...(f.blocks[2] as Arrow), route }), null);
  }
});

test("numbers and axes read cleanly", () => {
  assert.equal(formatNumber(-1200, "£"), "-£1,200");
  assert.equal(formatNumber(12500), "12.5k");
  assert.equal(formatNumber(48, "ms"), "48ms");
  assert.deepEqual(ticks(0, 34), [0, 10, 20, 30, 40]);
  assert.deepEqual(ticks(0, 0.3), [0, 0.1, 0.2, 0.3]);
});

test("in a post: drawn, marked for the editor on request, broken ones reported", async () => {
  const src = `Hi\n\n\`\`\`figure\n${serializeFigure(read({ blocks: [{ kind: "box", label: "Hello" }] }))}\n\`\`\`\n\n\`\`\`figure\nnope\n\`\`\`\n`;
  const plain = (await renderMarkdown(src)).html;
  assert.match(plain, /<figure class="fig fig--panel"><div/);
  assert.match(plain, /fig--broken/);
  assert.doesNotMatch(plain, /data-at/);
  const feed = (await renderMarkdown(src, { figuresAsText: true })).html;
  assert.match(feed, /<p><em>Hello\.<\/em><\/p>/);
  assert.doesNotMatch(feed, /<svg/);
  const at = /data-at="(\d+)-(\d+)"/.exec((await renderMarkdown(src, { markFigures: true })).html);
  assert.ok(src.slice(Number(at?.[1]), Number(at?.[2])).startsWith("```figure"));
  assert.equal(readingTime(src).words, 1);
});

test("services, boundaries and steps: drawn, described, and read back safely", async () => {
  const { inside } = await import("./figure.ts");
  const f = read({
    width: 960,
    blocks: [
      { kind: "group", id: "g", x: 0, y: 0, w: 400, h: 300, label: "Provider", glyph: "cloud" },
      {
        kind: "service",
        id: "s",
        x: 40,
        y: 80,
        w: 160,
        h: 60,
        glyph: "nope",
        label: "API",
        count: 3,
      },
      { kind: "service", id: "far", x: 600, y: 80, w: 160, h: 60, glyph: "queue", label: "<b>" },
      { kind: "badge", id: "n", x: 10, y: 10, w: 26, h: 26, text: "12345" },
    ],
  });
  const g = f.blocks[0];
  assert.ok(g?.kind === "group");
  assert.deepEqual(
    inside(f, g).map((b) => b.id),
    ["s", "n"]
  );
  assert.equal(f.blocks[1]?.kind === "service" && f.blocks[1].glyph, "server");
  const html = renderFigure(f);
  assert.match(html, /viewBox="0 0 960 /);
  assert.match(html, /fig--wide/);
  assert.match(html, /×3/);
  assert.match(html, /Provider contains API\./);
  assert.doesNotMatch(html, /<b>|NaN|undefined/);
  assert.deepEqual(parseFigure(serializeFigure(f)), f);
  assert.equal(read({ width: 5000, blocks: [] }).width, 640);
});

test("dots keep one speed and spacing, however long the line", () => {
  const dots = (x: number, more: object = {}) => {
    const html = renderFigure(
      read({
        width: 960,
        blocks: [
          { kind: "box", id: "a", x: 0, y: 0, w: 100, h: 50 },
          { kind: "box", id: "b", x, y: 0, w: 100, h: 50 },
          { kind: "arrow", id: "x", from: "a", to: "b", flow: true, ...more },
        ],
      })
    );
    return [...html.matchAll(/fig-packet"[^>]*--d:([\d.]+)s;--t:([\d.]+)s/g)].map((m) => ({
      delay: Number(m[1]),
      time: Number(m[2]),
    }));
  };
  // The line is 10 shorter than the gap between the boxes.
  assert.deepEqual([dots(170).length, dots(170)[0]?.time], [1, 1]);
  assert.deepEqual([dots(710).length, dots(710)[0]?.time], [10, 10]);
  assert.equal((dots(710)[1]?.delay ?? 0) - (dots(710)[0]?.delay ?? 0), 1);
  assert.equal(dots(710, { route: "curve" })[0]?.time, 10);
});

test("arrows level up, honour chosen sides, and never double back", () => {
  const make = (b: object, more: object) =>
    read({
      blocks: [
        { kind: "box", id: "a", x: 0, y: 100, w: 100, h: 60 },
        { kind: "box", id: "b", w: 100, h: 60, ...b },
        { kind: "arrow", id: "x", from: "a", to: "b", ...more },
      ],
    });
  const shape = (f: Figure) => arrowShape(f, f.blocks[2] as Arrow);
  for (const route of ["straight", "elbow"]) {
    const g = shape(make({ x: 200, y: 106 }, { route }));
    assert.equal(g?.start.y, g?.end.y, route);
  }
  const g = shape(make({ x: 200, y: 300 }, { route: "elbow", fromSide: "left", toSide: "right" }));
  assert.deepEqual(
    [g?.start, g?.end],
    [
      { x: -5, y: 130 },
      { x: 305, y: 330 },
    ]
  );
  assert.deepEqual(g?.endDir, { x: -1, y: 0 });
  assert.doesNotMatch(g?.d ?? "NaN", /NaN/);
});
