"use client";

import { insertCart } from "@portfolio/games/arcade/slot";
import { useMaybeDesktop } from "./desktop-context";
import { browseTo } from "./programs/browser/address";
import { EXTRAS, type ProjectSlug } from "./project-extras";

/** The card's two diversions. They need the desktop, so the no-JS copy of the
 *  page doesn't show them. */
export function ProjectActions({ slug, title }: { slug: ProjectSlug; title: string }) {
  const desktop = useMaybeDesktop();
  if (!desktop) return null;
  const x = EXTRAS[slug];
  return (
    <>
      <button
        type="button"
        className="project__btn"
        onClick={() => {
          insertCart(x.cart);
          desktop.openPanel("arcade");
        }}
      >
        <span aria-hidden="true">▶ </span>Play {x.game}
      </button>
      <button
        type="button"
        className="project__btn"
        aria-label={`Open ${title} in the web browser`}
        onClick={() => {
          browseTo(`http://${x.web}/`);
          desktop.openPanel("browser");
        }}
      >
        Open in browser
      </button>
    </>
  );
}
