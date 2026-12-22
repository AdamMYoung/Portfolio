import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import {
  type PostMeta,
  parseFrontmatter,
  stringifyPost,
  toMeta,
} from "@portfolio/blog/frontmatter";
import { guard, json } from "@/lib/guard";
import { changedOutside, deleted, fileRead, fileWritten, listChanged } from "@/lib/live-hub";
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
  const { slug, file } = await target(ctx);
  if (!file) return json({ error: "bad slug" }, 400);
  try {
    const text = await readFile(file, "utf8");
    fileRead(slug, text);
    const { data, body } = parseFrontmatter(text);
    return json({ meta: toMeta(data).meta, body });
  } catch {
    return json({ error: "not found" }, 404);
  }
}

/** Save. `?create=1` refuses to overwrite an existing file (a new post), and
 *  `?auto=1` (nobody pressed Save) one that was changed outside the editor. */
export async function PUT(req: Request, ctx: Ctx) {
  const denied = guard(req);
  if (denied) return denied;
  const { slug, file } = await target(ctx);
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

  const how = new URL(req.url).searchParams;
  const create = !!how.get("create");
  const text = stringifyPost(meta, payload.body);
  if (how.get("auto") && !create) {
    const now = await readFile(file, "utf8").catch(() => null);
    if (now !== text && changedOutside(slug, now))
      return json(
        {
          error: now
            ? "This post's file was changed outside the editor, so it has stopped saving itself. Press Save to keep what's here, or reload for the other version."
            : "This post's file has gone, so it has stopped saving itself. Press Save to put it back.",
        },
        409
      );
  }

  await mkdir(CONTENT_DIR, { recursive: true });
  try {
    // "wx" fails if the file exists: creating must never clobber another post.
    await writeFile(file, text, { flag: create ? "wx" : "w" });
    fileWritten(slug, text);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "EEXIST") {
      return json(
        {
          error:
            "There's already a post at that address. Change the title, or the address in Details.",
        },
        409
      );
    }
    throw e;
  }
  listChanged();
  return json({ ok: true });
}

export async function DELETE(req: Request, ctx: Ctx) {
  const denied = guard(req);
  if (denied) return denied;
  const { slug, file } = await target(ctx);
  if (!file) return json({ error: "bad slug" }, 400);
  await unlink(file).catch(() => {});
  deleted(slug, new URL(req.url).searchParams.get("by"));
  return json({ ok: true });
}
