import { readdirSync } from "node:fs";
import bundleAnalyzer from "@next/bundle-analyzer";
import createMDX from "@next/mdx";
import { securityHeaders } from "./security-headers.mjs";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The posts that can be liked, fixed at build: the API can't count on finding
  // content/ on disk once it's deployed.
  env: {
    BLOG_SLUGS: readdirSync(new URL("./content/blog", import.meta.url))
      .filter((f) => f.endsWith(".md"))
      .map((f) => f.slice(0, -3))
      .join(","),
  },
  poweredByHeader: false,
  // Auto-memoises the client components (desktop, window manager, games), so
  // dragging a window or ticking the clock doesn't re-render the whole tree.
  reactCompiler: true,
  // We keep repo-level AI guidance in the root, not per-app generated files.
  agentRules: false,
  pageExtensions: ["ts", "tsx", "mdx"],
  transpilePackages: [
    "@portfolio/blog",
    "@portfolio/design-tokens",
    "@portfolio/crt",
    "@portfolio/ui",
    "@portfolio/games",
  ],
  experimental: {
    // Keep barrel imports from dragging whole packages into a route.
    optimizePackageImports: ["@portfolio/ui", "@portfolio/crt"],
    // The whole site is one page with a single small stylesheet: inline it
    // into the prerendered HTML instead of a render-blocking <link>, so the
    // CRT paints on the first round trip.
    inlineCss: true,
  },
  images: {
    formats: ["image/avif", "image/webp"],
  },
  // Strip the console in prod except errors — smaller client bundles.
  compiler: {
    removeConsole: { exclude: ["error", "warn"] },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders() }];
  },
  async rewrites() {
    // Fall back to the EU host so a build without analytics env vars (local,
    // previews) still has valid rewrites; nothing calls /ingest without a token.
    const host = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com";
    const assets = host.replace("eu.i.", "eu-assets.i.");
    return [
      {
        source: "/ingest/static/:path*",
        destination: `${assets}/static/:path*`,
      },
      {
        source: "/ingest/array/:path*",
        destination: `${assets}/array/:path*`,
      },
      {
        source: "/ingest/:path*",
        destination: `${host}/:path*`,
      },
    ];
  },
  // Required to support PostHog trailing slash API requests
  skipTrailingSlashRedirect: true,
};

const withMDX = createMDX({
  // Turbopack requires serializable plugin entries — reference plugins by name.
  options: {
    remarkPlugins: [["remark-gfm", {}]],
    rehypePlugins: [["rehype-slug", {}]],
  },
});

const withAnalyzer = bundleAnalyzer({ enabled: process.env.ANALYZE === "true" });

export default withAnalyzer(withMDX(nextConfig));
