import { readingTime, renderMarkdown } from "@portfolio/blog/markdown";
import { guard, json } from "@/lib/guard";

export const dynamic = "force-dynamic";

/** Renders with the blog's own pipeline, so the preview is the real output. */
export async function POST(req: Request) {
  const denied = guard(req);
  if (denied) return denied;
  const { body } = (await req.json().catch(() => ({}))) as { body?: unknown };
  if (typeof body !== "string") return json({ error: "bad request" }, 400);
  const [{ html }, { minutes, words }] = await Promise.all([
    renderMarkdown(body, { markFigures: true }),
    Promise.resolve(readingTime(body)),
  ]);
  return json({ html, readingMinutes: minutes, words });
}
