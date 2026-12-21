import assert from "node:assert/strict";
import { test } from "node:test";
import { type Figure, readFigure } from "@portfolio/blog/figure";
import { LIBRARY, place, TEMPLATES } from "./figure-library.ts";
import {
  align,
  distribute,
  duplicate,
  figureAt,
  hit,
  moveBy,
  parseCells,
  remove,
  sequence,
  snapMove,
  toFence,
  toNumber,
  withContents,
  wrapInGroup,
} from "./figure-ops.ts";

const fig = (): Figure =>
  readFigure({
    height: 300,
    blocks: [
      { kind: "box", id: "a", x: 0, y: 0, w: 100, h: 50, dur: 0.5 },
      { kind: "box", id: "b", x: 200, y: 0, w: 100, h: 50, dur: 0.5 },
      { kind: "arrow", id: "ab", from: "a", to: "b", dur: 0.5 },
      { kind: "arrow", id: "loose", from: { x: 0, y: 200 }, to: { x: 50, y: 200 } },
    ],
  }) as Figure;

test("a figure is found from the cursor, and survives the round trip", () => {
  for (const t of TEMPLATES) {
    const text = `Before\n\n${toFence(t.figure)}\n\nAfter`;
    const found = figureAt(text, text.indexOf("blocks"));
    assert.deepEqual(found?.figure, t.figure, t.name);
    assert.equal(text.slice(found?.start, found?.end), toFence(t.figure));
    assert.equal(figureAt(text, 2), null);
  }
});

test("every tile makes a block that fits the canvas", () => {
  const empty = { ...fig(), blocks: [] };
  for (const g of LIBRARY)
    for (const t of g.tiles) {
      const b = place(t.make, { x: 630, y: 290 }, empty);
      assert.equal(b.kind, t.make.kind);
      if (b.kind !== "arrow") assert.ok(b.x >= 0 && b.x + b.w <= 640, t.name);
    }
});

test("moving, deleting and copying keep arrows sensible", () => {
  const moved = moveBy(fig(), ["a", "loose"], 10, 5).blocks;
  assert.deepEqual([moved[0]?.x, moved[0]?.y], [10, 5]);
  assert.deepEqual(moved[3], { ...moved[3], from: { x: 10, y: 205 }, to: { x: 60, y: 205 } });
  assert.deepEqual(
    remove(fig(), ["a"]).blocks.map((b) => b.id),
    ["b", "loose"]
  );
  const d = duplicate(fig(), ["a", "b", "ab"]);
  assert.equal(d.ids.length, 3);
  const copy = d.figure.blocks.find((b) => b.id === d.ids[2]);
  assert.deepEqual(
    [copy?.kind === "arrow" && copy.from, copy?.kind === "arrow" && copy.to],
    d.ids.slice(0, 2)
  );
});

test("snapping prefers another block's edge over the grid", () => {
  const s = snapMove({ x: 203, y: 97, w: 80, h: 40 }, [{ x: 205, y: 0, w: 100, h: 50 }], {
    width: 640,
    height: 300,
  });
  assert.equal(s.x, 205);
  assert.equal(s.y, 100);
  assert.deepEqual(s.guides, [{ axis: "x", at: 205 }]);
});

test("sequence follows the arrows and copes with a loop", () => {
  const at = (f: Figure) => Object.fromEntries(f.blocks.map((b) => [b.id, b.delay]));
  const t = at(sequence(fig()));
  assert.ok((t.a ?? 9) < (t.ab ?? 0) && (t.ab ?? 9) < (t.b ?? 0));
  const loop = fig();
  loop.blocks.push({
    ...(loop.blocks[2] as Figure["blocks"][0]),
    id: "ba",
    from: "b",
    to: "a",
  } as never);
  for (const d of Object.values(at(sequence(loop)))) assert.ok(Number.isFinite(d));
});

test("clipboard tables: tabs, CSV, thousands and currency", () => {
  assert.deepEqual(parseCells("a\t1\nb\t2\n"), [
    ["a", "1"],
    ["b", "2"],
  ]);
  assert.deepEqual(parseCells("a, 1,200\r\nb, 3"), [
    ["a", "1,200"],
    ["b", "3"],
  ]);
  assert.equal(toNumber("£1,200"), 1200);
  assert.equal(toNumber("45%"), 45);
  assert.equal(toNumber("n/a"), null);
  assert.equal(toNumber(""), null);
});

test("a boundary wraps, carries its contents, and can be reached past", () => {
  const w = wrapInGroup(fig(), ["a", "b"]);
  assert.ok(w);
  assert.equal(w.figure.blocks[0]?.id, w.id);
  assert.deepEqual(withContents(w.figure, [w.id]), [w.id, "a", "b"]);
  assert.equal(hit(w.figure, { x: 150, y: 25 }), undefined); // between the boxes
  assert.equal(hit(w.figure, { x: 50, y: 25 })?.id, "a");
  assert.equal(hit(w.figure, { x: 0, y: -28 })?.id, w.id); // its title
  assert.equal(wrapInGroup(fig(), ["loose"]), null);
});

test("aligning and spreading", () => {
  const f = readFigure({
    height: 300,
    blocks: [
      { kind: "box", id: "a", x: 0, y: 0, w: 100, h: 40 },
      { kind: "box", id: "b", x: 110, y: 30, w: 100, h: 60 },
      { kind: "box", id: "c", x: 400, y: 90, w: 100, h: 40 },
    ],
  }) as Figure;
  const ids = ["a", "b", "c"];
  assert.deepEqual(
    align(f, ids, "top").blocks.map((b) => b.y),
    [0, 0, 0]
  );
  assert.deepEqual(
    align(f, ids, "middle").blocks.map((b) => b.y + b.h / 2),
    [65, 65, 65]
  );
  assert.deepEqual(
    distribute(f, ids, "x").blocks.map((b) => b.x),
    [0, 200, 400]
  );
});
