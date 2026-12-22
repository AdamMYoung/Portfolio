import assert from "node:assert/strict";
import { test } from "node:test";
import { checks } from "./checks.ts";
import { headingsOf, highlight } from "./highlight.ts";
import { enter, pasteLink, slashAt, surround, tab } from "./typing.ts";

const kinds = (s: string) =>
  highlight(s)
    .filter((p) => p.kind !== "text")
    .map((p) => `${p.kind}:${p.text.trim()}`);

test("colouring never changes a character", () => {
  for (const s of [
    "",
    "\n\n",
    "# Hi *there*\n\n- [x] a **b** `c`\n> q\n\n```ts\nconst a = `**`;\n```\nend",
    "a_b_c __x__ *y* ~~z~~ [l](http://a.b/c_d_e) ![i](/x.png) [^1]\n[^1]: note",
    "⟦📊 Figure: x⟧ ** not bold ** `open",
    "```\nnever closed\n**x**",
    "---\n1. one\n2) two\n| a | b |",
  ])
    assert.equal(
      highlight(s)
        .map((p) => p.text)
        .join(""),
      s
    );
});

test("colouring knows Markdown", () => {
  assert.deepEqual(kinds("## Hi **you**"), [
    "mark:##",
    "heading:Hi",
    "mark:**",
    "strong:you",
    "mark:**",
  ]);
  assert.deepEqual(kinds("a snake_case_name and 2 * 3 * 4"), []);
  assert.deepEqual(kinds("[a](b)"), ["mark:[", "link:a", "mark:](", "url:b", "mark:)"]);
  assert.deepEqual(kinds("```\n**x**\n```"), ["mark:```", "code:**x**", "mark:```"]);
  assert.deepEqual(
    headingsOf("# A\n\n```\n## no\n```\n\n### B *c*").map((h) => [h.level, h.text, h.at]),
    [
      [2, "A", 0],
      [3, "B c", 20],
    ]
  );
});

test("Enter carries lists on and ends them", () => {
  const go = (s: string) => enter(s, s.length, s.length)?.text;
  assert.equal(go("- a"), "- a\n- ");
  assert.equal(go("  9. a"), "  9. a\n  10. ");
  assert.equal(go("- [x] a"), "- [x] a\n- [ ] ");
  assert.equal(go("> a"), "> a\n> ");
  assert.equal(go("x\n- a\n- "), "x\n- a\n");
  assert.equal(go("plain"), undefined);
  assert.equal(go("```\n- a"), undefined);
  assert.equal(enter("- a", 0, 0), null);
  assert.equal(enter("- ab", 3, 3)?.text, "- a\n- b");
});

test("Tab nests lists and nothing else", () => {
  assert.deepEqual(tab("- a", 3, 3, false), { text: "  - a", start: 5, end: 5 });
  assert.equal(tab("  - a", 5, 5, true)?.text, "- a");
  assert.equal(tab("1. a\n2. b", 0, 9, false)?.text, "   1. a\n   2. b");
  assert.equal(tab("words", 2, 2, false), null);
  assert.equal(tab("```\nx", 5, 5, false)?.text, "```\nx  ");
});

test("links, wrapping and the / menu", () => {
  assert.equal(pasteLink("see this", 4, 8, " https://a.b ")?.text, "see [this](https://a.b)");
  assert.equal(pasteLink("see this", 4, 4, "https://a.b"), null);
  assert.equal(pasteLink("see this", 4, 8, "words"), null);
  assert.equal(surround("a word", 2, 6, "`")?.text, "a `word`");
  assert.deepEqual(slashAt("x\n/hea", 6), { from: 2, query: "hea" });
  assert.equal(slashAt("and/or", 6), null);
  assert.equal(slashAt("/a b", 4), null);
  assert.equal(slashAt("```\n/", 5), null);
});

test("the checklist finds what's missing, and where", () => {
  const good = {
    title: "T",
    description: "A sentence that is long enough to be a useful description.",
    tags: ["a"],
    body: "## Hi\n\nWords ![a cat](/x.png) [l](https://a.b)\n\n```md\n![](/no.png)\n```",
  };
  assert.deepEqual(
    checks(good).filter((c) => !c.ok),
    []
  );
  const bad = checks({
    title: " ",
    description: "Short",
    tags: [],
    body: "## A\n\n#### B\n\n![](/x.png) [l](https://)\n\n```figure\nnope\n```",
  }).filter((c) => !c.ok);
  assert.deepEqual(
    bad.map((c) => [c.id, c.at ?? c.field]),
    [
      ["title", "title"],
      ["description", "description"],
      ["tags", "tags"],
      ["alt", 14],
      ["links", 26],
      ["headings", 6],
      ["figures", 41],
    ]
  );
});
