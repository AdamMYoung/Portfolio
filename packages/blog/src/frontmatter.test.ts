/** Run with `yarn workspace @portfolio/blog test` (node's built-in runner). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { isIsoDate, parseFrontmatter, stringifyPost, toMeta } from "./frontmatter.ts";

test("parses scalars, booleans, inline and block lists", () => {
  const { data, body } = parseFrontmatter(
    `---\ntitle: "A: tricky \\"title\\""\ndescription: plain words\ndate: 2026-01-02\ndraft: true\ntags: [one, "two, 2", three]\ncover: /blog/x/c.png\n---\n\n# Hi\n`
  );
  assert.equal(data.title, 'A: tricky "title"');
  assert.equal(data.description, "plain words");
  assert.equal(data.draft, true);
  assert.deepEqual(data.tags, ["one", "two, 2", "three"]);
  assert.equal(body, "# Hi\n");

  const block = parseFrontmatter("---\ntags:\n  - a\n  - 'b c'\n---\nx");
  assert.deepEqual(block.data.tags, ["a", "b c"]);
});

test("no frontmatter means body only; CRLF and BOM are tolerated", () => {
  assert.deepEqual(parseFrontmatter("just text"), { data: {}, body: "just text" });
  const { data, body } = parseFrontmatter("﻿---\r\ntitle: T\r\n---\r\nbody\r\n");
  assert.equal(data.title, "T");
  assert.equal(body, "body\n");
});

test("toMeta validates and normalises", () => {
  const ok = toMeta({
    title: "T",
    description: "D",
    date: "2026-02-28",
    tags: ["A B", "a-b", "c"],
  });
  assert.deepEqual(ok.problems, []);
  assert.deepEqual(ok.meta.tags, ["a-b", "c"]);
  assert.equal(ok.meta.draft, false);
  assert.equal(ok.meta.cover, null);

  const bad = toMeta({ title: "", date: "2026-02-31" });
  assert.equal(bad.problems.length, 3);
  assert.deepEqual(toMeta({ title: "T", date: "2026-01-01", draft: true }).problems, []);
  assert.ok(isIsoDate("2024-02-29"));
  assert.ok(!isIsoDate("2026-13-01"));
});

test("stringifyPost round-trips through parseFrontmatter", () => {
  const meta = {
    title: 'Colons: and "quotes"',
    description: "A # hash",
    date: "2026-12-21",
    tags: ["web", "next js"],
    draft: true,
    cover: "/blog/x/cover image.png",
  };
  const text = stringifyPost(meta, "\n\nBody\n\n\n");
  const parsed = parseFrontmatter(text);
  const back = toMeta(parsed.data);
  assert.deepEqual(back.problems, []);
  assert.equal(back.meta.title, meta.title);
  assert.equal(back.meta.description, meta.description);
  assert.deepEqual(back.meta.tags, ["web", "next-js"]);
  assert.equal(back.meta.cover, meta.cover);
  assert.equal(back.meta.draft, true);
  assert.equal(parsed.body, "Body\n");
});
