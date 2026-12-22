import assert from "node:assert/strict";
import { test } from "node:test";
import { securityHeaders } from "../../security-headers.js";

test("every response is framed by this site only and can't be sniffed", () => {
  const headers = new Map(securityHeaders().map((h) => [h.key, h.value]));
  assert.equal(headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(headers.get("X-Frame-Options"), "SAMEORIGIN");
  assert.ok(headers.get("Referrer-Policy"));
  assert.ok(headers.get("Permissions-Policy"));
  const csp = headers.get("Content-Security-Policy") ?? "";
  for (const rule of ["frame-ancestors 'self'", "object-src 'none'", "base-uri 'self'"]) {
    assert.match(csp, new RegExp(rule));
  }
  assert.doesNotMatch(csp, /unsafe-eval/);
});
