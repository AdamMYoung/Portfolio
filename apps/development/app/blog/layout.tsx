import "@portfolio/blog/styles.css";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { BLOG_TITLE } from "./data";

export const metadata: Metadata = {
  // Lets feed readers and browsers discover the feed from any blog page.
  alternates: {
    types: { "application/rss+xml": [{ url: "/blog/feed.xml", title: "Adam Young — Blog" }] },
  },
};

/** The blog is ordinary scrolling pages, not the CRT desktop; the same tokens
 *  (and so the same colour themes) style it. */
export default function BlogLayout({ children }: { children: ReactNode }) {
  return (
    <div className="blog-shell">
      <div className="blog-wrap">
        <nav className="blog-nav" aria-label="Blog">
          <Link href="/" className="blog-nav__brand">
            ▚ Adam Young
          </Link>
          <Link href="/blog">{BLOG_TITLE}</Link>
          <a href="/blog/feed.xml">RSS</a>
          <Link href="/">Desktop</Link>
        </nav>
        <main id="screen-content" tabIndex={-1} className="blog-main">
          {children}
        </main>
        <footer className="blog-footer">
          <p>
            © Adam M. Young. <Link href="/blog">All posts</Link> · <a href="/blog/feed.xml">RSS</a>{" "}
            · <Link href="/">Back to the desktop</Link>
          </p>
        </footer>
      </div>
    </div>
  );
}
