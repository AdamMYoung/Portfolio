import assert from "node:assert/strict";
import { test } from "node:test";
import { securityHeaders } from "../../../security-headers.mjs";
import {
  ARCHIVE,
  activeTab,
  HOME,
  LIVE_HOSTS,
  MAX_TABS,
  openTabs,
  placeOf,
  resolve,
  search,
  tabs,
  urlOf,
} from "./nav.ts";

test("what you type becomes an address, or a search", () => {
  assert.equal(resolve("  "), HOME);
  assert.equal(resolve("home.ay"), HOME);
  assert.equal(resolve("https://basement.ay"), "http://basement.ay/");
  assert.equal(resolve("apple.com/ipod"), "https://apple.com/ipod");
  assert.equal(resolve("About:Void"), "about:void");
  assert.equal(resolve("view-source:home.ay"), `view-source:${HOME}`);
  assert.equal(resolve("next.js caching"), "http://search.ay/?q=next.js%20caching");
  assert.equal(resolve("https://me:secret@example.com/"), "https://example.com/");
});

test("no address can become a script", () => {
  for (const bad of [
    "javascript:alert(1)",
    "data:text/html,<script>1</script>",
    "file:///etc/passwd",
  ]) {
    const p = placeOf(resolve(bad));
    assert.equal(p.kind === "page" && p.host, "search.ay", bad);
  }
});

test("places: mine are live, trailwise refuses, the rest is 1999", () => {
  assert.equal(placeOf("https://byhand.studio/").kind, "live");
  assert.equal(placeOf("https://www.trailwise.io/").kind, "refused");
  const self = placeOf("https://www.adammyoung.com/blog");
  assert.ok(self.kind === "live" && self.self && self.src === "/blog");
  const old = placeOf("https://apple.com/");
  assert.ok(old.kind === "archive" && old.src === `${ARCHIVE}/web/19990601if_/https://apple.com/`);
});

test("everything the browser frames is allowed by the CSP, and nothing more", () => {
  const csp = securityHeaders().find((h) => h.key === "Content-Security-Policy")?.value ?? "";
  const frames = /frame-src ([^;]+)/.exec(csp)?.[1]?.split(" ") ?? [];
  assert.deepEqual(
    [...frames].sort(),
    ["'self'", ARCHIVE, ...LIVE_HOSTS.map((h) => `https://${h}`)].sort()
  );
});

test("tabs keep their own history", () => {
  let s = openTabs();
  s = tabs(s, { type: "go", url: "http://a.ay/" });
  s = tabs(s, { type: "go", url: "http://b.ay/" });
  s = tabs(s, { type: "back" });
  assert.equal(urlOf(activeTab(s)), "http://a.ay/");
  s = tabs(s, { type: "go", url: "http://c.ay/" });
  assert.equal(urlOf(activeTab(tabs(s, { type: "forward" }))), "http://c.ay/");
  s = tabs(s, { type: "new" });
  assert.equal(urlOf(activeTab(s)), HOME);
  s = tabs(s, { type: "close", id: s.active });
  assert.equal(urlOf(activeTab(s)), "http://c.ay/");
  s = tabs(s, { type: "close", id: s.active });
  assert.equal(s.tabs.length, 1);
  assert.equal(urlOf(activeTab(s)), HOME);
  for (let i = 0; i < 20; i++) s = tabs(s, { type: "new" });
  assert.equal(s.tabs.length, MAX_TABS);
});

test("search ranks titles first and links to real pages", () => {
  const hits = search(
    {
      "about.md": "# Adam\n\nI like hiking.",
      "projects/trailwise.md": "# TrailWise\n\nA hiking app.",
      "blog/hiking-notes.md": "# Hiking notes\n\nBoots.",
    },
    "Hiking"
  );
  assert.deepEqual(
    hits.map((h) => h.path),
    ["/blog/hiking-notes", "/", "/projects"]
  );
  assert.deepEqual(search({ "a.md": "x" }, "zzz"), []);
});
