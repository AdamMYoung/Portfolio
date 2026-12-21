import type { Metadata } from "next";
import Link from "next/link";
import { SITE_NAME, SITE_URL } from "../site";
import {
  absolute,
  BLOG_DESCRIPTION,
  BLOG_TITLE,
  getPosts,
  getTags,
  isoDate,
  postPath,
} from "./data";
import { LdJson } from "./ld-json";

export async function generateMetadata(): Promise<Metadata> {
  const empty = (await getPosts()).length === 0;
  const social = { title: `${BLOG_TITLE} — Adam Young`, description: BLOG_DESCRIPTION };
  return {
    title: BLOG_TITLE,
    description: BLOG_DESCRIPTION,
    alternates: { canonical: "/blog" },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "en_GB",
      url: "/blog",
      images: [{ url: "/opengraph-image", width: 1200, height: 630 }],
      ...social,
    },
    twitter: { card: "summary_large_image", ...social },
    // Nothing published yet: a thin page shouldn't be indexed.
    ...(empty ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function BlogIndex() {
  const [posts, tags] = await Promise.all([getPosts(), getTags()]);

  return (
    <>
      <LdJson
        data={{
          "@context": "https://schema.org",
          "@type": "Blog",
          "@id": `${SITE_URL}/blog#blog`,
          url: `${SITE_URL}/blog`,
          name: `${SITE_NAME} — ${BLOG_TITLE}`,
          description: BLOG_DESCRIPTION,
          inLanguage: "en-GB",
          publisher: { "@id": `${SITE_URL}/#person` },
          blogPost: posts.map((p) => ({
            "@type": "BlogPosting",
            headline: p.title,
            url: absolute(postPath(p.slug)),
            datePublished: isoDate(p),
          })),
        }}
      />
      <h1 className="blog-heading">{BLOG_TITLE}</h1>
      <p className="blog-intro">{BLOG_DESCRIPTION}</p>

      {posts.length === 0 ? (
        <p className="blog-empty">Nothing here yet. Check back soon.</p>
      ) : (
        <ul className="blog-list">
          {posts.map((p) => (
            <li key={p.slug}>
              <article className="blog-card">
                <h2 className="blog-card__title">
                  <Link href={postPath(p.slug)}>{p.title}</Link>
                </h2>
                <p className="blog-meta">
                  <time dateTime={p.date}>{p.date}</time>
                  <span aria-hidden="true"> · </span>
                  {p.readingMinutes} min read
                  {p.draft ? <span className="blog-draft"> · draft</span> : null}
                </p>
                <p className="blog-card__desc">{p.description}</p>
                {p.tags.length ? (
                  <ul className="blog-tags" aria-label="Tags">
                    {p.tags.map((t) => (
                      <li key={t}>
                        <Link href={`/blog/tags/${t}`}>#{t}</Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </article>
            </li>
          ))}
        </ul>
      )}

      {tags.length ? (
        <section aria-labelledby="blog-tags-heading">
          <h2
            id="blog-tags-heading"
            className="blog-card__title"
            style={{ marginTop: "var(--space-8)" }}
          >
            Browse by tag
          </h2>
          <ul className="blog-tags" style={{ marginTop: "var(--space-3)" }}>
            {tags.map(({ tag, count }) => (
              <li key={tag}>
                <Link href={`/blog/tags/${tag}`}>
                  #{tag} ({count})
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
