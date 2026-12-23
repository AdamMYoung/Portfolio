import { createHmac, randomUUID } from "node:crypto";
import {
  BOARD_SIZE,
  type Boards,
  CEILINGS,
  type Counts,
  clean,
  counters,
  type Entry,
  initials,
  isScore,
  NAME_MAX,
  refusal,
  TEXT_MAX,
} from "./rules.ts";

/** The API behind everything visitors share: the guestbook, the arcade's boards
 *  and the counters. The store is passed in, so it's tested without Redis. With
 *  none configured, reads say `persisted: false` and the desktop keeps things in
 *  the visitor's own browser instead. */

export const KEYS = {
  guestbook: "ay:guestbook:v1",
  counts: "ay:counts:v1",
  board: (game: string) => `ay:scores:v1:${game}`,
};
const KEEP_ENTRIES = 500;
const SHOW_ENTRIES = 50;
const KEEP_SCORES = 100;
const MAX_BODY = 4096;

/** The parts of @upstash/redis used here. */
export type Store = {
  lpush(key: string, ...values: Entry[]): Promise<number>;
  ltrim(key: string, start: number, stop: number): Promise<unknown>;
  lrange(key: string, start: number, stop: number): Promise<unknown[]>;
  zadd(
    key: string,
    opts: { gt: true },
    member: { score: number; member: string }
  ): Promise<unknown>;
  zremrangebyrank(key: string, start: number, stop: number): Promise<number>;
  zrange(
    key: string,
    start: number,
    stop: number,
    opts: { rev: true; withScores: true }
  ): Promise<unknown[]>;
  hincrby(key: string, field: string, by: number): Promise<number>;
  hmget(key: string, ...fields: string[]): Promise<Record<string, unknown> | null>;
  multi(): {
    set(key: string, value: number, opts: { ex: number; nx: true }): unknown;
    incr(key: string): unknown;
    exec(): Promise<unknown[]>;
  };
};

/** Writes allowed from one network, per window. */
const LIMITS = {
  guestbook: { max: 3, seconds: 600 },
  scores: { max: 20, seconds: 600 },
  counts: { max: 40, seconds: 60 },
};

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** An IPv6 caller is known by its /64, which is what one household is given. */
export function networkOf(ip: string): string {
  const address = (ip.split("%")[0] ?? "").toLowerCase();
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(address)?.[1];
  if (mapped) return mapped;
  if (!address.includes(":")) return address;
  const [head = "", tail] = address.split("::");
  const groups = head ? head.split(":") : [];
  if (tail !== undefined) {
    const end = tail ? tail.split(":") : [];
    while (groups.length + end.length < 8) groups.push("0");
    groups.push(...end);
  }
  return groups
    .slice(0, 4)
    .map((g) => g.replace(/^0+(?=.)/, ""))
    .join(":");
}

export function createState({
  store,
  secret,
  posts,
}: {
  store: Store | null;
  secret: string;
  posts: readonly string[];
}) {
  const known = counters(posts);

  /** Fails open: a limiter that can't be reached mustn't stop everyone. */
  async function overLimit(db: Store, req: Request, what: keyof typeof LIMITS) {
    // Vercel sets both headers itself, replacing anything the caller sent.
    const ip = (req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for") ?? "")
      .split(",")[0]
      ?.trim();
    if (!ip) return false;
    const { max, seconds } = LIMITS[what];
    // Only a keyed hash is stored, and only until the window ends.
    const id = createHmac("sha256", secret).update(networkOf(ip)).digest("hex").slice(0, 32);
    const key = `ay:rl:${what}:${id}`;
    try {
      const tx = db.multi();
      tx.set(key, 0, { ex: seconds, nx: true });
      tx.incr(key);
      const [, count] = await tx.exec();
      return Number(count) > max;
    } catch {
      return false;
    }
  }

  const read =
    <T extends object>(empty: T, load: (db: Store) => Promise<T>) =>
    async () => {
      if (!store) return json({ ...empty, persisted: false });
      try {
        return json({ ...(await load(store)), persisted: true });
      } catch {
        return json({ ...empty, persisted: false });
      }
    };

  /** The checks every write shares, then the write itself. */
  const write =
    (
      what: keyof typeof LIMITS,
      save: (
        db: Store,
        body: Record<string, unknown>,
        limited: () => Promise<boolean>
      ) => Promise<Response>
    ) =>
    async (req: Request) => {
      if (!store) return json({ persisted: false }, 503);
      // Browsers always send this; another site's page can't write here.
      const site = req.headers.get("sec-fetch-site");
      if (site && site !== "same-origin") return json({ error: "Not from there." }, 403);
      if (!req.headers.get("content-type")?.startsWith("application/json"))
        return json({ error: "JSON only." }, 415);
      if (Number(req.headers.get("content-length")) > MAX_BODY)
        return json({ error: "Too long." }, 413);
      let body: unknown;
      try {
        const text = await req.text();
        if (text.length > MAX_BODY) return json({ error: "Too long." }, 413);
        body = JSON.parse(text);
      } catch {}
      if (!body || typeof body !== "object") return json({ error: "Bad request." }, 400);
      try {
        return await save(store, body as Record<string, unknown>, () =>
          overLimit(store, req, what)
        );
      } catch {
        return json({ persisted: false }, 503);
      }
    };

  const slowDown = () => json({ error: "That's a lot at once. Try again in a few minutes." }, 429);

  return {
    readGuestbook: read({ entries: [] as Entry[] }, async (db) => ({
      entries: (await db.lrange(KEYS.guestbook, 0, SHOW_ENTRIES - 1)).filter(isEntry),
    })),

    signGuestbook: write("guestbook", async (db, body, limited) => {
      const name = clean(body.name, NAME_MAX) || "anonymous";
      const text = clean(body.text, TEXT_MAX);
      const no = refusal(name, text);
      if (no) return json({ error: no }, 400);
      if (await limited()) return slowDown();
      const entry: Entry = { id: randomUUID(), name, text, at: new Date().toISOString() };
      await db.lpush(KEYS.guestbook, entry);
      await db.ltrim(KEYS.guestbook, 0, KEEP_ENTRIES - 1);
      return json({ entry, persisted: true }, 201);
    }),

    readScores: read({ boards: {} as Boards }, async (db) => {
      const games = Object.keys(CEILINGS);
      const tables = await Promise.all(games.map((g) => top(db, g)));
      return { boards: Object.fromEntries(games.map((g, i) => [g, tables[i] ?? []])) };
    }),

    /** One line on a board for each set of initials: their best. */
    addScore: write("scores", async (db, body, limited) => {
      const who = initials(body.who);
      if (!who) return json({ error: "Three letters or numbers, please." }, 400);
      if (!isScore(body.game, body.score)) return json({ error: "Bad request." }, 400);
      if (await limited()) return slowDown();
      const game = body.game as string;
      const key = KEYS.board(game);
      await db.zadd(key, { gt: true }, { score: body.score, member: who });
      await db.zremrangebyrank(key, 0, -KEEP_SCORES - 1);
      return json({ board: await top(db, game), persisted: true }, 201);
    }),

    readCounts: read({ counts: {} as Counts }, async (db) => {
      const stored = (await db.hmget(KEYS.counts, ...known)) ?? {};
      return { counts: Object.fromEntries(known.map((k) => [k, Number(stored[k]) || 0])) };
    }),

    addCount: write("counts", async (db, body, limited) => {
      const { name } = body;
      if (typeof name !== "string" || !known.includes(name))
        return json({ error: "Bad request." }, 400);
      if (await limited()) return slowDown();
      return json({ name, count: await db.hincrby(KEYS.counts, name, 1), persisted: true });
    }),
  };
}

async function top(db: Store, game: string) {
  const flat = await db.zrange(KEYS.board(game), 0, BOARD_SIZE - 1, {
    rev: true,
    withScores: true,
  });
  const board: { who: string; score: number }[] = [];
  for (let i = 0; i + 1 < flat.length; i += 2)
    // The client parses values that look like numbers, so 007 may come back as 7.
    board.push({ who: String(flat[i]).padStart(3, "0"), score: Number(flat[i + 1]) });
  return board;
}

const isEntry = (e: unknown): e is Entry => {
  const v = e as Entry | null;
  return (
    typeof v?.id === "string" &&
    typeof v.name === "string" &&
    typeof v.text === "string" &&
    typeof v.at === "string"
  );
};
