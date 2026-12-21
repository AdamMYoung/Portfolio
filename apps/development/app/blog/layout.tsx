import "@portfolio/blog/styles.css";
import { FigurePlayer } from "@portfolio/blog/figure-player";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  // Lets feed readers and browsers discover the feed from any blog page.
  alternates: {
    types: { "application/rss+xml": [{ url: "/blog/feed.xml", title: "Adam Young — Blog" }] },
  },
};

/** Without JS the screen never finishes its power-on sweep, and the window is
 *  never pulled back inside it. */
const NO_JS_CSS = `
.crt-screen--booting .crt-screen__content { transform: none; filter: none; opacity: 1; }
.rd-window { inset: 0 !important; width: auto !important; height: auto !important; }
`;

/** The blog's pages render inside the desktop's Blog window (the root layout
 *  puts them there); this is the window's contents. */
export default function BlogLayout({ children }: { children: ReactNode }) {
  return (
    <div className="blog-shell">
      <noscript>
        <style>{NO_JS_CSS}</style>
      </noscript>
      <div className="blog-wrap">
        <nav className="blog-nav" aria-label="Blog">
          <Link href="/blog">All posts</Link>
          <a href="/blog/feed.xml">RSS</a>
        </nav>
        <div className="blog-main">
          <FigurePlayer />
          {children}
        </div>
      </div>
    </div>
  );
}
