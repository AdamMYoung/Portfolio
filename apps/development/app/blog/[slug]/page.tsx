import { PostArticle } from "@portfolio/blog/article";
import { renderMarkdown } from "@portfolio/blog/markdown";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PERSON_NAME, SITE_NAME, SITE_URL } from "../../site";
import { absolute, getPost, getPosts, isoDate, postPath } from "../data";
import { LdJson } from "../ld-json";

// Unknown slugs 404; every post is generated at build time.
export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getPosts()).map((p) => ({ slug: p.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getPost((await params).slug);
  if (!post) return {};
  const url = postPath(post.slug);
  const social = { title: `${post.title} — Adam Young`, description: post.description };
  return {
    title: post.title,
    description: post.description,
    keywords: post.tags,
    authors: [{ name: PERSON_NAME, url: SITE_URL }],
    alternates: { canonical: url },
    // The post's own opengraph-image / twitter-image (next to this page) supply the card.
    openGraph: {
      type: "article",
      siteName: SITE_NAME,
      locale: "en_GB",
      url,
      publishedTime: isoDate(post),
      authors: [PERSON_NAME],
      tags: post.tags,
      ...social,
    },
    twitter: { card: "summary_large_image", creator: "@AdamMYoung_", ...social },
    // A draft is only ever visible in dev, but never let one be indexed.
    ...(post.draft ? { robots: { index: false, follow: false } } : {}),
  };
}

export default async function PostPage({ params }: Props) {
  const post = await getPost((await params).slug);
  if (!post) notFound();
  const { html } = await renderMarkdown(post.body);
  const url = absolute(postPath(post.slug));

  return (
    <>
      <LdJson
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "BlogPosting",
              "@id": `${url}#post`,
              mainEntityOfPage: { "@type": "WebPage", "@id": url },
              headline: post.title,
              description: post.description,
              url,
              datePublished: isoDate(post),
              dateModified: isoDate(post),
              inLanguage: "en-GB",
              wordCount: post.words,
              keywords: post.tags.join(", "),
              image: [post.cover ? absolute(post.cover) : `${url}/opengraph-image`],
              author: { "@id": `${SITE_URL}/#person` },
              publisher: { "@id": `${SITE_URL}/#person` },
              isPartOf: { "@id": `${SITE_URL}/blog#blog` },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
                { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE_URL}/blog` },
                { "@type": "ListItem", position: 3, name: post.title, item: url },
              ],
            },
          ],
        }}
      />
      <nav className="blog-crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link> / <Link href="/blog">Blog</Link>
      </nav>
      <PostArticle
        meta={post}
        html={html}
        readingMinutes={post.readingMinutes}
        tagHref={(t) => `/blog/tags/${t}`}
      />
    </>
  );
}
