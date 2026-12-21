import { access, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { guard, json } from "@/lib/guard";
import { cleanFilename, IMAGES_DIR, SLUG, safeJoin } from "@/lib/paths";

export const dynamic = "force-dynamic";

const MAX_BYTES = 25 * 1024 * 1024;
const exists = (p: string) =>
  access(p).then(
    () => true,
    () => false
  );

/** Raw file body → `public/blog/<slug>/<name>`. Returns the path to put in Markdown.
 *  An existing file is never overwritten; a numeric suffix is added instead. */
export async function POST(req: Request) {
  const denied = guard(req);
  if (denied) return denied;

  const q = new URL(req.url).searchParams;
  const slug = q.get("slug") ?? "";
  const name = cleanFilename(q.get("name") ?? "");
  if (!SLUG.test(slug)) return json({ error: "Set the post's slug first." }, 400);
  if (!name) return json({ error: "Images only: png, jpg, gif, webp, avif or svg." }, 400);

  const bytes = Buffer.from(await req.arrayBuffer());
  if (!bytes.length) return json({ error: "empty file" }, 400);
  if (bytes.length > MAX_BYTES) return json({ error: "That file is over 25 MB." }, 413);

  const dir = safeJoin(IMAGES_DIR, slug);
  if (!dir) return json({ error: "bad slug" }, 400);
  await mkdir(dir, { recursive: true });

  const ext = path.extname(name);
  const stem = path.basename(name, ext);
  let final = name;
  for (let n = 2; await exists(path.join(dir, final)); n++) final = `${stem}-${n}${ext}`;

  await writeFile(path.join(dir, final), bytes);
  return json({ url: `/blog/${slug}/${final}`, name: final });
}
