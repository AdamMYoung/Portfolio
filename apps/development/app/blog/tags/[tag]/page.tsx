import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SITE_NAME } from "../../../site";
import { getPosts, getTags, postPath } from "../../data";

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getTags()).map(({ tag }) => ({ tag }));
}

type Props = { params: Promise<{ tag: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tag } = await params;
  const description = `Posts tagged #${tag} on Adam Young's blog.`;
  return {
    title: `#${tag}`,
    description,
    alternates: { canonical: `/blog/tags/${tag}` },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      url: `/blog/tags/${tag}`,
      title: `#${tag} — Adam Young`,
      description,
    },
    twitter: { card: "summary", title: `#${tag} — Adam Young`, description },
  };
}

export default async function TagPage({ params }: Props) {
  const { tag } = await params;
  const posts = (await getPosts()).filter((p) => p.tags.includes(tag));
  if (!posts.length) notFound();

  return (
    <>
      <nav className="blog-crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link> / <Link href="/blog">Blog</Link>
      </nav>
      <h1 className="blog-heading">#{tag}</h1>
      <p className="blog-intro">
        {posts.length} {posts.length === 1 ? "post" : "posts"}
      </p>
      <ul className="blog-list">
        {posts.map((p) => (
          <li key={p.slug}>
            <article className="blog-card">
              <h2 className="blog-card__title">
                <Link href={postPath(p.slug)}>{p.title}</Link>
              </h2>
              <p className="blog-meta">
                <time dateTime={p.date}>{p.date}</time> · {p.readingMinutes} min read
              </p>
              <p className="blog-card__desc">{p.description}</p>
            </article>
          </li>
        ))}
      </ul>
    </>
  );
}
