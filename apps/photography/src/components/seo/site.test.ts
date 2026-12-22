import assert from "node:assert/strict";
import { test } from "node:test";

import { cardTitle, PAGE_TITLES } from "./site.ts";

test("the social card draws the site's own titles only", () => {
  for (const title of Object.values(PAGE_TITLES)) assert.equal(cardTitle(title), title);
  assert.equal(cardTitle([PAGE_TITLES.list, "x"]), PAGE_TITLES.list);
  for (const other of [undefined, "", "Anything else", `${PAGE_TITLES.list} and more`]) {
    assert.equal(cardTitle(other), "");
  }
});
