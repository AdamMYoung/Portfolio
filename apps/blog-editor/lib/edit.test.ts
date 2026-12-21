import assert from "node:assert/strict";
import { test } from "node:test";
import { altFromFilename, insertBlock, prefixLines, slugify, wrap } from "./edit.ts";

test("wrap wraps a selection, uses a placeholder when empty, and unwraps", () => {
  const w = wrap("say hello now", 4, 9, "**");
  assert.equal(w.text, "say **hello** now");
  assert.deepEqual([w.start, w.end], [6, 11]);
  const again = wrap(w.text, w.start, w.end, "**");
  assert.equal(again.text, "say hello now");
  const empty = wrap("", 0, 0, "_", "_", "italic");
  assert.equal(empty.text, "_italic_");
  assert.deepEqual([empty.start, empty.end], [1, 7]);
});

test("prefixLines toggles a prefix across every selected line", () => {
  const t = "one\ntwo\nthree";
  const on = prefixLines(t, 0, 7, "- ");
  assert.equal(on.text, "- one\n- two\nthree");
  assert.equal(prefixLines(on.text, on.start, on.end, "- ").text, t);
  assert.equal(prefixLines(t, 0, 7, (i) => `${i + 1}. `).text, "1. one\n2. two\nthree");
});

test("insertBlock keeps blank lines around the block", () => {
  assert.equal(insertBlock("a\n\nb", 3, 3, "BLOCK").text, "a\n\nBLOCK\n\nb");
  assert.equal(insertBlock("para", 4, 4, "BLOCK").text, "para\n\nBLOCK");
  assert.equal(insertBlock("", 0, 0, "BLOCK").text, "BLOCK");
});

test("slugify and altFromFilename", () => {
  assert.equal(slugify("Hello, Wörld! It's 2026"), "hello-world-it-s-2026");
  assert.equal(slugify("  --  "), "");
  assert.equal(altFromFilename("my-cool_gif.gif"), "my cool gif");
});
