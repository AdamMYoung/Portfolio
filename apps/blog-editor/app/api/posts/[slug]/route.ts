import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import {
  type PostMeta,
  parseFrontmatter,
  stringifyPost,
  toMeta,
} from "@portfolio/blog/frontmatter";
import { guard, json } from "@/lib/guard";
import { CONTENT_DIR, SLUG, safeJoin } from "@/lib/paths";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string }> };

async function target(ctx: Ctx) {
  const { slug } = await ctx.params;
  const file = SLUG.test(slug) ? safeJoin(CONTENT_DIR, `${slug}.md`) : null;
  return { slug, file };
}

export async function GET(req: Request, ctx: Ctx) {
  const denied = guard(req);
  if (denied) return denied;
  const { file } = await target(ctx);
  if (!file) return json({ error: "bad slug" }, 400);
  try {
    const { data, body } = parseFrontmatter(await readFile(file, "utf8"));
    return json({ meta: toMeta(data).meta, body });
  } catch {
    return json({ error: "not found" }, 404);
  }
}

/** Save. `?create=1` refuses to overwrite an existing file (a new post). */
export async function PUT(req: Request, ctx: Ctx) {
  const denied = guard(req);
  if (denied) return denied;
  const { file } = await target(ctx);
  if (!file) return json({ error: "Slugs are lowercase letters, numbers and dashes." }, 400);

  const payload = (await req.json().catch(() => null)) as {
    meta?: Partial<PostMeta>;
    body?: unknown;
  } | null;
  if (!payload || typeof payload.body !== "string") return json({ error: "bad request" }, 400);
  const { meta, problems } = toMeta({
    title: payload.meta?.title ?? "",
    description: payload.meta?.description ?? "",
    date: payload.meta?.date ?? "",
    tags: payload.meta?.tags ?? [],
    draft: payload.meta?.draft === true,
    cover: payload.meta?.cover ?? "",
  });
  if (problems.length) return json({ error: problems.join("; ") }, 422);

  await mkdir(CONTENT_DIR, { recursive: true });
  try {
    // "wx" fails if the file exists: creating must never clobber another post.
    await writeFile(file, stringifyPost(meta, payload.body), {
      flag: new URL(req.url).searchParams.get("create") ? "wx" : "w",
    });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "EEXIST") {
      return json({ error: "A post with that slug already exists." }, 409);
    }
    throw e;
  }
  return json({ ok: true });
}

export async function DELETE(req: Request, ctx: Ctx) {
  const denied = guard(req);
  if (denied) return denied;
  const { file } = await target(ctx);
  if (!file) return json({ error: "bad slug" }, 400);
  await unlink(file).catch(() => {});
  return json({ ok: true });
}
