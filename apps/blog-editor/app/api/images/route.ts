import { readdir } from "node:fs/promises";
import path from "node:path";
import { guard, json } from "@/lib/guard";
import { IMAGE_TYPES, IMAGES_DIR, SLUG, safeJoin } from "@/lib/paths";

export const dynamic = "force-dynamic";

/** Images already uploaded for a post, for the cover picker. */
export async function GET(req: Request) {
  const denied = guard(req);
  if (denied) return denied;
  const slug = new URL(req.url).searchParams.get("slug") ?? "";
  const dir = SLUG.test(slug) ? safeJoin(IMAGES_DIR, slug) : null;
  if (!dir) return json({ images: [] });
  const files = await readdir(dir).catch(() => [] as string[]);
  return json({
    images: files
      .filter((f) => path.extname(f).toLowerCase() in IMAGE_TYPES)
      .sort()
      .map((f) => `/blog/${slug}/${f}`),
  });
}
