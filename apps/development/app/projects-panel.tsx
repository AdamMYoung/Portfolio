import Blurdle, { meta as blurdle } from "@/content/projects/blurdle.mdx";
import ByHand, { meta as byhand } from "@/content/projects/byhand.mdx";
import Chronicle, { meta as chronicle } from "@/content/projects/chronicle.mdx";
import Photography, { meta as photography } from "@/content/projects/photography.mdx";
import TrailWise, { meta as trailwise } from "@/content/projects/trailwise.mdx";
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
 *  a consistent header. Zero client JS. */
export function ProjectsPanel() {
  return (
    <div className="projects">
      {PROJECTS.map(({ slug, Body, meta }) => (
        // The id makes each project linkable: /projects#trailwise
        <article key={slug} id={slug} className="projects__item">
          <header className="projects__head">
            <h2>
              <ProjectLink href={meta.url ?? "#"} title={meta.title}>
                {meta.title}
              </ProjectLink>
            </h2>
            <p className="projects__year">{meta.year}</p>
          </header>
          {meta.stack ? (
            <ul className="projects__stack" aria-label="Tech stack">
              {meta.stack.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          ) : null}
          <Body />
        </article>
      ))}
    </div>
  );
}
