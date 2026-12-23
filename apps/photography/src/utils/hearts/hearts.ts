import { createHmac } from "node:crypto";
import type { NextApiRequest, NextApiResponse } from "next";

/** The logic behind pages/api/hearts.ts, with the store and the photo listing
 *  passed in so it can be tested without either. */

export const KEY = "pg:hearts:v1";
/** Hearts allowed from one network per window. */
export const LIMIT = 30;
export const WINDOW_SECONDS = 60;
const LIST_TTL_MS = 10 * 60 * 1000;

export type HeartStore = {
  hincrby(key: string, field: string, by: number): Promise<number>;
  hmget(key: string, ...fields: string[]): Promise<Record<string, unknown> | null>;
  multi(): {
    set(key: string, value: number, opts: { ex: number; nx: true }): unknown;
    incr(key: string): unknown;
    exec(): Promise<unknown[]>;
  };
};

/** One bucket listing per instance per ten minutes, however many requests ask.
 *  A failed listing isn't kept. */
export const cachedPhotos = (list: () => Promise<string[]>, now: () => number = Date.now) => {
  let cached: Promise<Set<string>> | null = null;
  let expires = 0;
  return (): Promise<Set<string>> => {
    if (!cached || now() >= expires) {
      expires = now() + LIST_TTL_MS;
      cached = list().then(
        (paths) => new Set(paths),
        (error) => {
          cached = null;
          throw error;
        }
      );
    }
    return cached;
  };
};

/** An IPv4 address as it is; an IPv6 one cut to its /64, which is what one
 *  household or phone is usually given. */
export const networkOf = (ip: string): string => {
  const address = ip.split("%")[0]!.toLowerCase();
  const mapped = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return mapped[1]!;
  if (!address.includes(":")) return address;
  const [head = "", tail] = address.split("::");
  const groups = head ? head.split(":") : [];
  if (tail !== undefined) {
    const end = tail ? tail.split(":") : [];
    while (groups.length + end.length < 8) groups.push("0");
    groups.push(...end);
  }
  return `${groups
    .slice(0, 4)
    .map((g) => g.replace(/^0+(?=.)/, ""))
    .join(":")}::/64`;
};

const first = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value)?.split(",")[0]?.trim();

/** Fails open: a limiter that can't be reached mustn't stop hearts. */
const overLimit = async (store: HeartStore, req: NextApiRequest, secret: string) => {
  // Vercel sets both headers itself, replacing anything the caller sent.
  const ip =
    first(req.headers["x-real-ip"]) ||
    first(req.headers["x-forwarded-for"]) ||
    req.socket?.remoteAddress;
  if (!ip) return false;
  // Only a keyed hash is stored, and only until the window ends.
  const id = createHmac("sha256", secret).update(networkOf(ip)).digest("hex").slice(0, 32);
  const key = `pg:hearts:rl:${id}`;
  try {
    const tx = store.multi();
    tx.set(key, 0, { ex: WINDOW_SECONDS, nx: true });
    tx.incr(key);
    const [, count] = await tx.exec();
    return Number(count) > LIMIT;
  } catch {
    return false;
  }
};

const safeParse = (s: string): { path?: unknown } | null => {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
};

export const createHeartsHandler = ({
  store,
  photos,
  secret,
}: {
  store: HeartStore | null;
  photos: () => Promise<Set<string>>;
  secret: string;
}) =>
  async function handler(req: NextApiRequest, res: NextApiResponse) {
    res.setHeader("Cache-Control", "no-store");

    if (req.method !== "GET" && req.method !== "POST") {
      res.setHeader("Allow", "GET, POST");
      return res.status(405).json({ error: "method not allowed" });
    }

    if (!store) {
      return res.status(200).json({ hearts: {}, persisted: false });
    }

    try {
      if (req.method === "POST") {
        if (await overLimit(store, req, secret)) {
          res.setHeader("Retry-After", String(WINDOW_SECONDS));
          return res.status(429).json({ error: "too many hearts" });
        }
        const body = typeof req.body === "string" ? safeParse(req.body) : req.body;
        const path = typeof body?.path === "string" ? body.path : null;
        if (!path) return res.status(400).json({ error: "path required" });
        if (!(await photos()).has(path)) return res.status(404).json({ error: "unknown photo" });
        const count = await store.hincrby(KEY, path, 1);
        return res.status(200).json({ path, count, persisted: true });
      }

      // Asks for the known photos only, so nothing else in the hash is ever sent.
      const known = [...(await photos())];
      const stored = known.length ? await store.hmget(KEY, ...known) : null;
      const hearts = Object.fromEntries(
        Object.entries(stored ?? {}).filter(([, count]) => count != null)
      );
      return res.status(200).json({ hearts, persisted: true });
    } catch {
      // A flaky store or listing must not take the gallery down.
      return res.status(200).json({ hearts: {}, persisted: false });
    }
  };
