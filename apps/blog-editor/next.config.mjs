/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // We keep repo-level AI guidance in the root, not per-app generated files.
  agentRules: false,
  transpilePackages: ["@portfolio/blog", "@portfolio/design-tokens"],
};

export default nextConfig;
