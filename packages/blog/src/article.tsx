import type { PostMeta } from "./frontmatter.ts";

export const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

type Props = {
  meta: PostMeta;
  html: string;
  readingMinutes: number;
  /** Where tag chips link to; the editor passes none and gets plain chips. */
  tagHref?: (tag: string) => string;
};

/** One post exactly as the reader sees it. Used by the blog's post page and by
 *  the editor's live preview, so the two cannot drift apart. Presentational
 *  only: no hooks, so it renders on the server and in the browser. */
export function PostArticle({ meta, html, readingMinutes, tagHref }: Props) {
  return (
    <article className="blog-article">
      <header className="blog-article__head">
        <h1 className="blog-article__title">{meta.title || "Untitled post"}</h1>
        {meta.description ? <p className="blog-article__lede">{meta.description}</p> : null}
        <p className="blog-meta">
          {meta.date ? <time dateTime={meta.date}>{formatDate(meta.date)}</time> : null}
          <span aria-hidden="true"> · </span>
          <span>{readingMinutes} min read</span>
          {meta.draft ? <span className="blog-draft"> · draft</span> : null}
        </p>
        {meta.tags.length ? (
          <ul className="blog-tags" aria-label="Tags">
            {meta.tags.map((t) => (
              <li key={t}>{tagHref ? <a href={tagHref(t)}>#{t}</a> : <span>#{t}</span>}</li>
            ))}
          </ul>
        ) : null}
      </header>
      {meta.cover ? (
        // A plain <img> on purpose: next/image would flatten an animated GIF.
        // It is the largest thing on screen, so it loads first.
        <img
          className="blog-cover"
          src={meta.cover}
          alt=""
          loading="eager"
          fetchPriority="high"
          decoding="async"
        />
      ) : null}
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: HTML is our own Markdown pipeline's output (raw HTML in the source is dropped) */}
      <div className="blog-prose" dangerouslySetInnerHTML={{ __html: html }} />
    </article>
  );
}
