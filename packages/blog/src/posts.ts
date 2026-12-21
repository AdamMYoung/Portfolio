import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { type PostMeta, parseFrontmatter, toMeta } from "./frontmatter.ts";
import { readingTime } from "./markdown.ts";

export type Post = PostMeta & {
  slug: string;
  body: string;
  words: number;
  readingMinutes: number;
};

export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Drafts show in `next dev` and the editor, never in a production build —
 *  unless `BLOG_INCLUDE_DRAFTS=1` (used to check the sample post renders). */
export const includeDrafts = () =>
  process.env.NODE_ENV !== "production" || process.env.BLOG_INCLUDE_DRAFTS === "1";

export function parsePost(slug: string, source: string): Post {
  const { data, body } = parseFrontmatter(source);
  const { meta, problems } = toMeta(data);
  if (problems.length) throw new Error(`blog/${slug}.md: ${problems.join("; ")}`);
  const { words, minutes } = readingTime(body);
  return { ...meta, slug, body, words, readingMinutes: minutes };
}

/** Every post in `dir`, newest first. A malformed post throws, so it fails the build. */
export async function readPosts(dir: string, opts: { drafts?: boolean } = {}): Promise<Post[]> {
  const drafts = opts.drafts ?? includeDrafts();
  let files: string[] = [];
  try {
    files = await readdir(dir);
  } catch {
    return [];
  }
  const posts = await Promise.all(
    files
      .filter((f) => f.endsWith(".md") && SLUG.test(f.slice(0, -3)))
      .map(async (f) => parsePost(f.slice(0, -3), await readFile(path.join(dir, f), "utf8")))
  );
  return posts
    .filter((p) => drafts || !p.draft)
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
}

export function tagsOf(posts: Post[]) {
  const counts = new Map<string, number>();
  for (const t of posts.flatMap((p) => p.tags)) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}
