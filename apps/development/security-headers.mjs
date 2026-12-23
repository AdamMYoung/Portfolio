/** Sent with every response (see next.config.mjs). HSTS comes from Vercel. */
export function securityHeaders() {
  const development = process.env.NODE_ENV === "development";
  // PostHog serves its scripts, data and toolbar from several of its subdomains.
  const posthog = ["https://*.posthog.com"];
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  if (host && URL.canParse(host)) posthog.push(new URL(host).origin);

  const csp = {
    "default-src": ["'self'"],
    // Next's prerendered pages carry inline scripts, so no nonce or hash.
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      ...posthog,
      // The dev server evaluates modules, and Vercel Analytics loads its debug script.
      ...(development ? ["'unsafe-eval'", "https://va.vercel-scripts.com"] : []),
    ],
    "style-src": ["'self'", "'unsafe-inline'", ...posthog],
    "img-src": ["'self'", "data:", "blob:", "https:"],
    "media-src": ["'self'", "blob:", "https:"],
    "font-src": ["'self'", "data:", ...posthog],
    "connect-src": ["'self'", "data:", "blob:", ...posthog, ...(development ? ["ws:"] : [])],
    "worker-src": ["'self'", "blob:"],
    // What the in-app browser shows (LIVE_HOSTS and ARCHIVE in app/programs/browser/nav.ts).
    "frame-src": [
      "'self'",
      "https://photography.adammyoung.com",
      "https://byhand.studio",
      "https://chronicle.adammyoung.com",
      "https://blurdle.fun",
      "https://web.archive.org",
    ],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'self'"],
  };

  return [
    {
      key: "Content-Security-Policy",
      value: Object.entries(csp)
        .map(([name, sources]) => `${name} ${sources.join(" ")}`)
        .join("; "),
    },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "SAMEORIGIN" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    },
  ];
}
