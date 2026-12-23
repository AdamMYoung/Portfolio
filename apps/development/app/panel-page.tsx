import type { ReactNode } from "react";
import { BLOG_ID, pathOf } from "./routes";

const NAV = [
  { id: "about", label: "About" },
  { id: "projects", label: "Projects" },
  { id: "careers", label: "Careers" },
  { id: BLOG_ID, label: "Blog" },
  { id: "contact", label: "Contact" },
];

/** A page of the site: the blog's own surface and column (@portfolio/blog), so
 *  every page matches it, tinted by `.page--<id>` in globals.css. */
export function PanelPage({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div className={`blog-shell page page--${id}`}>
      <div className="blog-wrap">
        <nav className="blog-nav" aria-label="Pages">
          {NAV.map((n) => (
            <a key={n.id} href={pathOf(n.id)} aria-current={n.id === id ? "page" : undefined}>
              {n.label}
            </a>
          ))}
        </nav>
        <div className="blog-main">{children}</div>
      </div>
    </div>
  );
}
