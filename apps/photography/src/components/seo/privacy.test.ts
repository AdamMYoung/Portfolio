import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (file: string) => readFileSync(file, "utf8");

test("the privacy page is in the sitemap and linked from the banner, footer and splash", () => {
  assert.match(read("pages/sitemap.xml.ts"), /urlEntry\("\/privacy"/);
  for (const file of [
    "src/components/consent/CookieBanner.tsx",
    "pages/_app.tsx",
    "pages/index.tsx",
  ]) {
    assert.match(read(file), /href="\/privacy"/, file);
  }
  assert.match(read("pages/privacy.tsx"), /ico\.org\.uk/);
});
