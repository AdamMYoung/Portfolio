import assert from "node:assert/strict";
import { test } from "node:test";
import { readingTime, renderMarkdown } from "./markdown.ts";

test("renders GFM: tables, task lists, strikethrough, footnotes", async () => {
  const { html } = await renderMarkdown(
    "| a | b |\n|---|---|\n| 1 | 2 |\n\n- [x] done\n- [ ] todo\n\n~~gone~~\n\nNote[^1]\n\n[^1]: the note\n"
  );
  assert.match(html, /<div class="blog-table"[^>]*><table>/);
  assert.match(html, /type="checkbox"/);
  assert.match(html, /<del>gone<\/del>/);
  assert.match(html, /footnote/i);
});

test("a # becomes the only-h2 and headings are collected with ids", async () => {
  const { html, headings } = await renderMarkdown("# Top\n\n## Second\n\n### Third\n");
  assert.ok(!html.includes("<h1"));
  assert.deepEqual(
    headings.map((h) => [h.depth, h.id]),
    [
      [2, "top"],
      [2, "second"],
      [3, "third"],
    ]
  );
});

test("code is highlighted, images are lazy, external links are safe, raw html is dropped", async () => {
  const { html } = await renderMarkdown(
    "```ts\nconst a = 1;\n```\n\n![alt](/blog/x/a.gif)\n\n[out](https://example.com) [in](/blog)\n\n<script>alert(1)</script>\n"
  );
  assert.match(html, /hljs-keyword/);
  assert.match(html, /<img [^>]*loading="lazy"/);
  assert.match(html, /href="https:\/\/example.com"[^>]*rel="noopener noreferrer"/);
  assert.doesNotMatch(html, /<script/);
  assert.doesNotMatch(html, /href="\/blog"[^>]*target/);
});

test("reading time ignores code and has a floor of one minute", () => {
  assert.deepEqual(readingTime("hello world"), { words: 2, minutes: 1 });
  const long = `${"word ".repeat(460)}\n\n\`\`\`\n${"code ".repeat(1000)}\n\`\`\``;
  assert.deepEqual(readingTime(long), { words: 460, minutes: 2 });
});
