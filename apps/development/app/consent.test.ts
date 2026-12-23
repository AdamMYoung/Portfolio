import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// Read, not imported: PostHog is a lazy import the test runner can't stand in for.
test("PostHog never records sessions", () => {
  const source = readFileSync(new URL("./consent.ts", import.meta.url), "utf8");
  assert.match(source, /posthog\.init\([\s\S]*disable_session_recording: true,[\s\S]*\}\);/);
});
