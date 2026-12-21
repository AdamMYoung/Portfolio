import assert from "node:assert/strict";
import { test } from "node:test";
import {
  checkLayout,
  type Drawn,
  drawFigure,
  editFigure,
  guide,
  samplePath,
} from "./figure-agent.ts";
import { TEMPLATES } from "./figure-library.ts";

const draw = (blocks: object[], more: object = {}) =>
  drawFigure({ width: 960, blocks, ...more }) as Drawn;
const svc = (id: string, x: number, y: number, more: object = {}) => ({
  kind: "service",
  id,
  label: id,
  x,
  y,
  ...more,
});

test("a sound figure has no problems, gets a height, and is put in order", () => {
  const d = draw([
    svc("api", 60, 80),
    svc("db", 400, 80, { glyph: "database" }),
    { kind: "arrow", id: "a", from: "api", to: "db" },
    { kind: "group", id: "g", label: "Cloud", x: 30, y: 30, w: 600, h: 140 },
  ]);
  assert.deepEqual([d.notes, checkLayout(d.figure)], [[], []]);
  assert.equal(d.figure.blocks[0]?.id, "g"); // behind what it surrounds
  assert.equal(d.figure.height, 200);
  const at = (id: string) => d.figure.blocks.find((b) => b.id === id)?.delay ?? -1;
  assert.ok(at("api") < at("a") && at("a") < at("db"));
});

test("what couldn't be used is said, not swallowed", () => {
  const d = draw([
    svc("a", 0, 0, { glyph: "nginx", colour: "red" }),
    { kind: "teapot", id: "t" },
    svc("a", 300, 0),
  ]);
  assert.equal(d.figure.blocks.length, 1);
  assert.match(d.notes.join("\n"), /glyph "nginx" isn't allowed, used "server"/);
  assert.match(d.notes.join("\n"), /"colour" isn't a field/);
  assert.match(d.notes.join("\n"), /no kind "teapot"/);
  assert.match(d.notes.join("\n"), /"a" is used twice/);
  assert.equal(typeof drawFigure({}), "string");
});

test("layout problems name the blocks", () => {
  const says = (blocks: object[], re: RegExp, more?: object) =>
    assert.match(checkLayout(draw(blocks, more).figure).join("\n"), re);
  says([svc("a", 0, 0), svc("b", 100, 20)], /"a".* and "b".* overlap by 80×40/);
  says([svc("a", 900, 0)], /"a".*runs off/);
  says([svc("a", 0, 0), { kind: "arrow", id: "x", from: "a", to: "zz" }], /points at "zz"/);
  says(
    [
      svc("a", 0, 0),
      svc("m", 300, 0),
      svc("b", 600, 0),
      { kind: "arrow", id: "x", from: "a", to: "b" },
    ],
    /passes through "m"/
  );
  says(
    [{ kind: "group", id: "g", label: "G", x: 100, y: 0, w: 300, h: 200 }, svc("a", 20, 60)],
    /straddles/
  );
  says([svc("a", 0, 0, { sub: "a very long second line indeed" })], /cut off.*make w about \d+/);
});

test("edits change only what they name", () => {
  const { figure } = draw([
    svc("a", 0, 0),
    svc("b", 400, 0),
    { kind: "arrow", id: "x", from: "a", to: "b" },
  ]);
  const d = editFigure(figure, {
    set: [{ id: "a", status: "up" }, svc("c", 400, 200)],
    remove: ["b", "nope"],
    caption: "Hi",
  }) as Drawn;
  assert.deepEqual(
    d.figure.blocks.map((b) => b.id),
    ["a", "c"]
  );
  const a = d.figure.blocks[0];
  assert.ok(a?.kind === "service" && a.status === "up" && a.label === "a");
  assert.equal(d.figure.caption, "Hi");
  assert.deepEqual(d.notes, ['"nope" isn\'t in the figure.']);
  assert.ok(d.figure.height >= 260);
});

test("our own templates pass their own checks, and paths are followed", () => {
  for (const t of TEMPLATES) assert.deepEqual(checkLayout(t.figure), [], t.name);
  const p = samplePath("M0 0H100V50");
  assert.deepEqual(
    [p[0], p.at(-1)],
    [
      { x: 0, y: 0 },
      { x: 100, y: 50 },
    ]
  );
  assert.ok(JSON.stringify(guide()).length < 16_000);
});
