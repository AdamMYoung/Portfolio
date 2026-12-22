import assert from "node:assert/strict";
import { test } from "node:test";
import { collapse, edited, toBody, toView } from "./chips.ts";

const fence = (caption: string, x = 1) =>
  `\`\`\`figure\n{"height": 200, "caption": "${caption}", "blocks": [{"kind":"box","id":"a","x":${x}}]}\n\`\`\``;
const A = fence("Old setup");
const body = `Hi\n\n${A}\n\nBye`;
const v = collapse(body);
const chip = "⟦📊 Figure: Old setup⟧";
const type = (text: string, cursor = 0) => edited(v, text, cursor, v.fences);

test("a figure is one line, and comes back exactly", () => {
  assert.equal(v.text, `Hi\n\n${chip}\n\nBye`);
  assert.equal(type(v.text).body, body);
  const broken = "```figure\nnope\n```";
  assert.equal(collapse(broken).text, broken);
  const two = collapse(`${A}\n\n${fence("Old setup", 2)}\n\n${A}`);
  assert.equal(two.text, `${chip}\n\n⟦📊 Figure 2: Old setup⟧\n\n${chip}`);
});

test("typing round it changes only the text", () => {
  assert.deepEqual(type(`Hi!\n\n${chip}\n\nBye`, 3), {
    body: body.replace("Hi", "Hi!"),
    cursor: 3,
  });
  const end = `Hi\n\n${chip}\n\nBye!`;
  assert.deepEqual(type(end, end.length), { body: `${body}!`, cursor: body.length + 1 });
  // Straight after or before the chip: moved to a line of its own.
  const joined = type(`Hi\n\n${chip}x\n\nBye`, 4 + chip.length + 1);
  assert.equal(joined.body, `Hi\n\n${A}\n\nx\n\nBye`);
  assert.equal(joined.body[joined.cursor - 1], "x");
  assert.equal(type(`Hi\n\nx${chip}\n\nBye`, 5).body, `Hi\n\nx\n\n${A}\n\nBye`);
});

test("a chip is all or nothing, and undo brings it back", () => {
  const cut = (n: number) => `Hi\n\n${chip.slice(0, -n)}\n\nBye`;
  assert.equal(type(cut(1)).body, "Hi\n\n\n\nBye");
  assert.equal(type(cut(8)).body, "Hi\n\n\n\nBye");
  const middle = `Hi\n\n${chip.replace("Old", "Ol")}\n\nBye`;
  assert.equal(type(middle).body, "Hi\n\n\n\nBye");
  assert.equal(type(v.text.replace("Old", "Olxd")).body, body);
  const gone = collapse("Hi\n\n\n\nBye");
  assert.equal(edited(gone, v.text, 0, v.fences).body, body);
});

test("positions convert both ways", () => {
  for (const [view, real] of [
    [0, 0],
    [4, 4],
    [4 + chip.length, 4 + A.length],
    [v.text.length, body.length],
  ] as const) {
    assert.equal(toBody(v, view), real);
    assert.equal(toView(v, real), view);
  }
  assert.equal(toBody(v, 8), 4);
});
