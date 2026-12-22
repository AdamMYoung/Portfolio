import { guard, json } from "@/lib/guard";
import type { Doc } from "@/lib/live";
import { join, push } from "@/lib/live-hub";
import { SLUG } from "@/lib/paths";

export const dynamic = "force-dynamic";

/** Everything that happens to a post, as server-sent events. With no `slug`
 *  (a new post), only news about the list. */
export async function GET(req: Request) {
  const denied = guard(req);
  if (denied) return denied;
  const q = new URL(req.url).searchParams;
  const slug = q.get("slug") ?? "";
  const id = q.get("id") ?? "";
  if (!id || (slug && !SLUG.test(slug))) return json({ error: "bad request" }, 400);

  const text = new TextEncoder();
  let stop = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(ctl) {
      const write = (s: string) => {
        try {
          ctl.enqueue(text.encode(s));
        } catch {
          stop();
        }
      };
      const leave = join({
        id,
        slug,
        send: (event, data) => write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
      });
      const beat = setInterval(() => write(": still here\n\n"), 20_000);
      stop = () => {
        clearInterval(beat);
        leave();
      };
      req.signal.addEventListener("abort", () => {
        stop();
        try {
          ctl.close();
        } catch {}
      });
    },
    cancel: () => stop(),
  });
  return new Response(stream, {
    // no-transform: compression would hold events back.
    headers: { "content-type": "text/event-stream", "cache-control": "no-cache, no-transform" },
  });
}

export async function POST(req: Request) {
  const denied = guard(req);
  if (denied) return denied;
  const p = (await req.json().catch(() => null)) as {
    slug?: unknown;
    id?: unknown;
    base?: Doc;
    doc?: Doc;
  } | null;
  if (
    typeof p?.slug !== "string" ||
    !SLUG.test(p.slug) ||
    typeof p.id !== "string" ||
    typeof p.base?.body !== "string" ||
    typeof p.doc?.body !== "string"
  )
    return json({ error: "bad request" }, 400);
  return json(push(p.slug, p.id, p.base, p.doc));
}
