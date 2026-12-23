import { PixelArt } from "@portfolio/games/pixel-art";
import Blurdle, { meta as blurdle } from "@/content/projects/blurdle.mdx";
import ByHand, { meta as byhand } from "@/content/projects/byhand.mdx";
import Chronicle, { meta as chronicle } from "@/content/projects/chronicle.mdx";
import Photography, { meta as photography } from "@/content/projects/photography.mdx";
import TrailWise, { meta as trailwise } from "@/content/projects/trailwise.mdx";
import { ProjectActions } from "./project-actions";
import { EXTRAS, isProject } from "./project-extras";
import { ProjectLink } from "./project-link";

/** `slug` is the file in content/projects — the markdown route reads it. */
export const PROJECTS = [
  { slug: "trailwise", Body: TrailWise, meta: trailwise },
  { slug: "byhand", Body: ByHand, meta: byhand },
  { slug: "chronicle", Body: Chronicle, meta: chronicle },
  { slug: "photography", Body: Photography, meta: photography },
  { slug: "blurdle", Body: Blurdle, meta: blurdle },
];

/** Server component — the Projects window body. Renders every project's MDX with
 *  a consistent header; only the two buttons under each are client JS. */
export function ProjectsPanel() {
  return (
    <div className="projects">
      {PROJECTS.map(({ slug, Body, meta }) => (
        // The id makes each project linkable: /projects#trailwise
        <article key={slug} id={slug} className={`project glow accent--${slug}`}>
          <header className="project__head">
            {isProject(slug) ? <PixelArt name={EXTRAS[slug].art} className="project__art" /> : null}
            <div>
              <h2 className="project__title">
                <ProjectLink href={meta.url ?? "#"} title={meta.title}>
                  {meta.title}
                </ProjectLink>
              </h2>
              <p className="blog-meta">{meta.year}</p>
            </div>
          </header>
          {meta.stack ? (
            <ul className="projects__stack" aria-label="Tech stack">
              {meta.stack.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          ) : null}
          <div className="blog-prose">
            <Body />
          </div>
          <footer className="project__foot">
            <ProjectLink href={meta.url ?? "#"} title={meta.title} className="project__btn">
              Visit<span className="sr-only"> {meta.title}</span> <span aria-hidden="true">↗</span>
            </ProjectLink>
            {isProject(slug) ? <ProjectActions slug={slug} title={meta.title} /> : null}
          </footer>
        </article>
      ))}
    </div>
  );
}
