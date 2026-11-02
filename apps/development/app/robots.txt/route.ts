import { SITE_URL } from "../site";

// A route handler, not robots.ts: MetadataRoute.Robots can't express
// Content-Signal (https://contentsignals.org/).
export const dynamic = "force-static";

export function GET() {
  return new Response(
    `User-agent: *
Content-Signal: ai-train=no, search=yes, ai-input=yes
Allow: /
Disallow: /ingest/

Host: ${SITE_URL}
Sitemap: ${SITE_URL}/sitemap.xml
`,
    { headers: { "Content-Type": "text/plain" } }
  );
}
