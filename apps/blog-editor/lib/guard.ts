/** The editor writes files, so every request must be local and deliberate:
 *  - Host must be localhost / 127.0.0.1 (blocks DNS rebinding),
 *  - same-origin if the browser says where it came from,
 *  - anything that changes state needs a custom header, which a web page on
 *    another origin cannot send without a CORS preflight we never answer.
 *  Returns a 403 Response to send, or null to carry on. */
export function guard(req: Request): Response | null {
  const host = req.headers.get("host") ?? "";
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return deny("local only");
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== host) return deny("cross-origin");
  if (req.method !== "GET" && req.headers.get("x-blog-editor") !== "1")
    return deny("missing header");
  return null;
}

const deny = (why: string) => new Response(`Forbidden: ${why}`, { status: 403 });

export const json = (data: unknown, status = 200) => Response.json(data, { status });
