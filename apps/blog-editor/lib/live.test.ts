import assert from "node:assert/strict";
import { test } from "node:test";
import { type Doc, diff, mergeDoc, mergeText, shift } from "./live.ts";
import { changedOutside, deleted, fileRead, fileWritten, join, push } from "./live-hub.ts";

const doc = (d: Partial<Doc> = {}): Doc => ({
  title: "T",
  description: "",
  date: "2026-01-01",
  tagsText: "",
  draft: true,
  cover: "",
  body: "one two three",
  dirty: false,
  canvas: null,
  ...d,
});
const figure = { width: 640, height: 200, background: "panel", caption: "", alt: "", blocks: [] };

test("edits in different places are both kept, in either order", () => {
  const base = "one two three";
  const a = "one! two three";
  const b = "one two three four";
  assert.equal(mergeText(base, a, b), "one! two three four");
  assert.equal(mergeText(base, b, a), "one! two three four");
  assert.equal(mergeText(base, base, b), b);
  assert.equal(mergeText(base, a, a), a);
  // Both typing at the same spot: nobody's words are lost.
  assert.equal(mergeText("x", "xA", "xB"), "xBA");
  assert.equal(mergeText("abc", "aXc", "aYc"), "aXc");
});

test("a cursor stays by its words", () => {
  const x = diff("hello world", "hello big world");
  assert.equal(shift(3, x), 3);
  assert.equal(shift(11, x), 15);
});

test("saved means the text that was saved", () => {
  const base = doc({ body: "a", dirty: true });
  const save = doc({ body: "a", dirty: false });
  assert.equal(mergeDoc(base, save, base).dirty, false);
  // Typed elsewhere while the save was running.
  assert.equal(mergeDoc(base, save, doc({ body: "ab", dirty: true })).dirty, true);
  assert.equal(mergeDoc(base, doc({ body: "ab", dirty: true }), save).dirty, true);
});

test("an open figure still points at its block after text is added above", () => {
  const canvas = { figure, range: [4, 7], unsaved: false } as Doc["canvas"];
  const base = doc({ canvas });
  const out = mergeDoc(base, base, doc({ canvas, body: "one two three" }));
  assert.deepEqual(out.canvas?.range, [4, 7]);
  const mine = doc({ canvas: { figure, range: [4, 7], unsaved: true } as Doc["canvas"] });
  const moved = mergeDoc(base, mine, doc({ canvas, body: "zero one two three" }));
  assert.deepEqual(moved.canvas?.range, [9, 12]);
});

test("the hub: late windows catch up, changes reach the others, last one out clears it", () => {
  const seen: Record<string, [string, unknown][]> = { a: [], b: [] };
  const enter = (id: "a" | "b") =>
    join({ id, slug: "p", send: (e, d) => e !== "windows" && seen[id]?.push([e, d]) });
  const leaveA = enter("a");
  assert.deepEqual(seen.a?.[0]?.[1], { rev: 0, doc: null });
  const first = push("p", "a", doc(), doc());
  const leaveB = enter("b");
  assert.deepEqual(seen.b?.[0]?.[1], first);
  const next = push("p", "a", doc(), doc({ title: "New", dirty: true }));
  assert.ok(next.rev > first.rev);
  assert.deepEqual(seen.b?.[1]?.[1], next);
  assert.equal(seen.a?.length, 1);
  // Opening with a stale file can't overwrite work in progress.
  assert.equal(push("p", "b", doc({ title: "Old" }), doc({ title: "Old" })).doc?.title, "New");
  // Two windows coming back to a restarted server, each with its own edits.
  deleted("p", "a");
  assert.deepEqual(
    seen.b?.slice(2).map(([e]) => e),
    ["gone", "list"]
  );
  push("p", "a", doc(), doc({ body: "one! two three" }));
  const both = push("p", "b", doc(), doc({ body: "one two three four" }));
  assert.equal(both.doc?.body, "one! two three four");
  leaveA();
  leaveB();
  const leave = enter("a");
  assert.deepEqual(seen.a?.at(-1)?.[1], { rev: 0, doc: null });
  leave();
});

test("a file changed by something else is noticed", () => {
  assert.equal(changedOutside("f", "anything"), false);
  fileRead("f", "one");
  assert.equal(changedOutside("f", "one"), false);
  assert.equal(changedOutside("f", "two"), true);
  assert.equal(changedOutside("f", null), true);
  fileWritten("f", "two");
  assert.equal(changedOutside("f", "two"), false);
  // Another window opening the post doesn't hide a change from unsaved work.
  push("f", "a", doc(), doc({ dirty: true }));
  fileRead("f", "three");
  assert.equal(changedOutside("f", "three"), true);
  deleted("f", "a");
  assert.equal(changedOutside("f", null), false);
});
