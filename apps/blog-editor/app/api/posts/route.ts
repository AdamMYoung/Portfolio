import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { parseFrontmatter, toMeta } from "@portfolio/blog/frontmatter";
import { guard, json } from "@/lib/guard";
import { CONTENT_DIR, SLUG } from "@/lib/paths";

export const dynamic = "force-dynamic";

/** Every post file, drafts included, newest first. A broken file is listed with
 *  its problems rather than hiding it. */
export async function GET(req: Request) {
  const denied = guard(req);
  if (denied) return denied;

  let files: string[] = [];
  try {
    files = await readdir(CONTENT_DIR);
  } catch {}
  const posts = await Promise.all(
    files
      .filter((f) => f.endsWith(".md") && SLUG.test(f.slice(0, -3)))
      .map(async (f) => {
        const slug = f.slice(0, -3);
        const { data } = parseFrontmatter(await readFile(path.join(CONTENT_DIR, f), "utf8"));
        const { meta, problems } = toMeta(data);
        return {
          slug,
          title: meta.title || slug,
          date: meta.date,
          draft: meta.draft,
          tags: meta.tags,
          problems,
        };
      })
  );
  posts.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
  return json({ posts });
}
