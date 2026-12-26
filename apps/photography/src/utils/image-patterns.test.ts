import assert from "node:assert/strict";
import { test } from "node:test";
import { matchRemotePattern } from "next/dist/shared/lib/match-remote-pattern.js";
import config from "../../next.config.js";

// The optimiser caches by the whole source URL, so a query string nobody issued
// would mean another billed transformation of the same photo.
test("the image optimiser takes bucket photos, but not with a query string", () => {
  const patterns = config.images?.remotePatterns ?? [];
  const allowed = (url: string) =>
    patterns.some((pattern) => matchRemotePattern(pattern, new URL(url)));
  const photo = "https://images.photography.adammyoung.com/trip/IMG%200001.jpg";

  assert.ok(allowed(photo));
  assert.ok(!allowed(`${photo}?x=1`));
  assert.ok(!allowed("https://example.com/IMG.jpg"));
});
