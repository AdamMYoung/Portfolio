import path from "node:path";
import { readPosts } from "@portfolio/blog/posts";
import { source, toMarkdown } from "../markdown-source";
import { PROJECTS } from "../projects-panel";

// The terminal's real files: the pages, the projects and the blog, as plain
// Markdown. Built once; the terminal fetches it the first time it opens.
export const dynamic = "force-static";

export async function GET() {
  const files: Record<string, string> = {};
  for (const page of ["about", "careers", "contact"]) {
    files[`${page}.md`] = toMarkdown(await source(`${page}.mdx`));
  }
  for (const { slug, meta } of PROJECTS) {
    files[`projects/${slug}.md`] =
      `# ${meta.title}\n\n${meta.year ?? ""}  ${meta.url ?? ""}\n${meta.stack ? `Stack: ${meta.stack.join(", ")}\n` : ""}\n${toMarkdown(await source(`projects/${slug}.mdx`))}\n`;
  }
  for (const p of await readPosts(path.join(process.cwd(), "content", "blog"))) {
    files[`blog/${p.slug}.md`] =
      `# ${p.title}\n${p.date}  ${p.tags.map((t) => `#${t}`).join(" ")}\n\n${p.body}`;
  }
  return Response.json(files);
}
