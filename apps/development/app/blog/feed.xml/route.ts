import { renderMarkdown } from "@portfolio/blog/markdown";
import { SITE_URL } from "../../site";
import { absolute, BLOG_DESCRIPTION, getPosts, isoDate, postPath } from "../data";

// RSS 2.0 with the full post in content:encoded. Built once at build time.
export const dynamic = "force-static";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** Feed readers show the HTML away from the site, so paths must be absolute. */
const absolutise = (html: string) => html.replace(/(src|href)="\/(?!\/)/g, `$1="${SITE_URL}/`);
/** `]]>` would end the CDATA section early. */
const cdata = (s: string) => `<![CDATA[${s.replace(/]]>/g, "]]]]><![CDATA[>")}]]>`;

export async function GET() {
  const posts = await getPosts();
  const items = await Promise.all(
    posts.map(async (p) => {
      const url = absolute(postPath(p.slug));
      const { html } = await renderMarkdown(p.body, { figuresAsText: true });
      return `    <item>
      <title>${esc(p.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${new Date(isoDate(p)).toUTCString()}</pubDate>
      <description>${esc(p.description)}</description>
${p.tags.map((t) => `      <category>${esc(t)}</category>`).join("\n")}
      <content:encoded>${cdata(absolutise(html))}</content:encoded>
    </item>`;
    })
  );
  const built = posts[0] ? new Date(isoDate(posts[0])).toUTCString() : new Date(0).toUTCString();

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>Adam Young — Blog</title>
    <link>${SITE_URL}/blog</link>
    <description>${esc(BLOG_DESCRIPTION)}</description>
    <language>en-GB</language>
    <lastBuildDate>${built}</lastBuildDate>
    <atom:link href="${SITE_URL}/blog/feed.xml" rel="self" type="application/rss+xml" />
${items.join("\n")}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
