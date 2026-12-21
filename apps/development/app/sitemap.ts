import type { MetadataRoute } from "next";
import { getPosts, getTags, isoDate, postPath } from "./blog/data";
import { ROUTES } from "./routes";
import { SITE_URL } from "./site";

// One URL per content panel (app/routes.ts). Each renders the desktop with
// that window already open, so every entry has real content behind it; the
// games are linkable but deliberately not listed.
// No lastModified: it was `new Date()`, so every fetch claimed every page had
// just changed, and a lastmod that's always "now" teaches crawlers to ignore it.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = ROUTES.filter((r) => r.index).map((r) => ({
    url: `${SITE_URL}${r.path}`,
    changeFrequency: "monthly",
    priority: r.path === "/" ? 1 : 0.8,
  }));

  // The blog: the index, each post (lastModified is the post's own date, which
  // does change only when it is rewritten) and each tag page. Nothing until
  // there is a published post; a blog with no posts isn't worth a crawl.
  const [posts, tags] = await Promise.all([getPosts(), getTags()]);
  if (!posts.length) return pages;
  return [
    ...pages,
    {
      url: `${SITE_URL}/blog`,
      lastModified: isoDate(posts[0] as (typeof posts)[number]),
      changeFrequency: "weekly",
      priority: 0.7,
    },
    ...posts.map((p) => ({
      url: `${SITE_URL}${postPath(p.slug)}`,
      lastModified: isoDate(p),
      changeFrequency: "yearly" as const,
      priority: 0.6,
    })),
    ...tags.map(({ tag }) => ({
      url: `${SITE_URL}/blog/tags/${tag}`,
      changeFrequency: "monthly" as const,
      priority: 0.3,
    })),
  ];
}
