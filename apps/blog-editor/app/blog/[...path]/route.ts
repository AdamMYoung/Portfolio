import { readFile } from "node:fs/promises";
import path from "node:path";
import { guard } from "@/lib/guard";
import { IMAGE_TYPES, IMAGES_DIR, safeJoin } from "@/lib/paths";

export const dynamic = "force-dynamic";

/** Serves the blog's `public/blog/…` images at the same URLs the real site uses,
 *  so the preview's `![](/blog/my-post/pic.gif)` just works. */
export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const denied = guard(req);
  if (denied) return denied;
  const file = safeJoin(IMAGES_DIR, ...(await params).path);
  const type = file ? IMAGE_TYPES[path.extname(file).toLowerCase()] : undefined;
  if (!file || !type) return new Response("Not found", { status: 404 });
  try {
    return new Response(await readFile(file), {
      headers: {
        "Content-Type": type,
        "Cache-Control": "no-store",
        // An SVG opened directly must not be able to run script.
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
