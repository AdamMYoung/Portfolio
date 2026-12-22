import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ROUTES } from "./routes.ts";

const read = (file: string) => readFileSync(new URL(file, import.meta.url), "utf8");

test("the privacy page is listed, linked from the banner and has a contact route", () => {
  assert.equal(ROUTES.find((r) => r.path === "/privacy")?.index, true);
  assert.match(read("./cookie-banner.tsx"), /href="\/privacy"/);
  const page = read("../content/privacy.mdx");
  assert.match(page, /mailto:adam@adammyoung\.com/);
  assert.match(page, /ico\.org\.uk/);
});
