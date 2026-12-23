import assert from "node:assert/strict";
import { test } from "node:test";
import { CARTS, HIDDEN_CART } from "../../../../packages/games/src/arcade/carts.ts";
import { CEILINGS, clean, initials, refusal, weekOf } from "./rules.ts";
import { createState, KEYS, networkOf, type Store } from "./state.ts";

function fake() {
  const lists = new Map<string, unknown[]>();
  const sets = new Map<string, Map<string, number>>();
  const hash = new Map<string, number>();
  const keys = new Map<string, number>();
  const list = (k: string) => lists.get(k) ?? [];
  const sorted = (k: string) => [...(sets.get(k) ?? [])].sort((a, b) => a[1] - b[1]);
  const store: Store = {
    lpush: async (k, ...v) => lists.set(k, [...v, ...list(k)]).size,
    ltrim: async (k, a, b) => lists.set(k, list(k).slice(a, b + 1)),
    lrange: async (k, a, b) => list(k).slice(a, b + 1),
    zadd: async (k, _o, m) => {
      const s = sets.get(k) ?? new Map<string, number>();
      s.set(m.member, Math.max(m.score, s.get(m.member) ?? 0));
      sets.set(k, s);
    },
    expire: async () => 1,
    zremrangebyrank: async (k, a, b) => {
      const all = sorted(k);
      const end = all.length + b;
      const kept = all.filter((_, i) => i < a || i > end);
      sets.set(k, new Map(kept));
      return all.length - kept.length;
    },
    zrange: async (k, a, b) =>
      sorted(k)
        .reverse()
        .slice(a, b + 1)
        .flat(),
    hincrby: async (_k, f, by) => {
      hash.set(f, (hash.get(f) ?? 0) + by);
      return hash.get(f) as number;
    },
    hmget: async (_k, ...f) => Object.fromEntries(f.map((x) => [x, hash.get(x) ?? null])),
    multi: () => {
      let count = 0;
      let last: unknown[] | null = null;
      const set = (k: string) => {
        if (!sets.has(k)) sets.set(k, new Map());
        return sets.get(k) as Map<string, number>;
      };
      return {
        zadd: (k, m) => set(k).set(m.member, m.score),
        zremrangebyscore: (k, a, b) => {
          for (const [m, s] of set(k)) if (s >= a && s <= b) set(k).delete(m);
        },
        expire: () => 1,
        zcard: (k) => {
          last = [1, 0, 1, set(k).size];
        },
        set: (k) => keys.has(k) || keys.set(k, 0),
        incr: (k) => {
          count = (keys.get(k) ?? 0) + 1;
          keys.set(k, count);
        },
        exec: async () => last ?? [null, count],
      };
    },
  };
  return { store, lists, keys };
}

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("https://x.test/api", {
    method: "POST",
    headers: { "content-type": "application/json", "x-real-ip": "203.0.113.9", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const make = (store: Store | null, now?: () => number) =>
  createState({ store, secret: "s", posts: ["first-post"], now });

test("an entry goes in clean, comes back out, and is limited to a few at a time", async () => {
  const { store, keys } = fake();
  const api = make(store);
  const res = await api.signGuestbook(post({ name: " Sam\u202e ", text: "hello\n\n<b>there</b>" }));
  assert.equal(res.status, 201);
  const { entries } = (await (await api.readGuestbook()).json()) as {
    entries: { name: string; text: string }[];
  };
  assert.equal(entries[0]?.name, "Sam");
  assert.equal(entries[0]?.text, "hello <b>there</b>");
  await api.signGuestbook(post({ text: "two" }));
  await api.signGuestbook(post({ text: "three" }));
  assert.equal((await api.signGuestbook(post({ text: "four" }))).status, 429);
  // The caller's address is never stored as it is.
  assert.ok([...keys.keys()].every((k) => !k.includes("203.0.113.9")));
});

test("links, rudeness, blanks, other sites and nonsense are refused", async () => {
  const { store, lists } = fake();
  const api = make(store);
  for (const text of [
    "",
    "   ",
    "buy at http://spam.example",
    "see cheap-pills.shop now",
    "fuuuck this",
  ])
    assert.equal((await api.signGuestbook(post({ text }))).status, 400, text);
  assert.equal((await api.signGuestbook(post("{"))).status, 400);
  assert.equal((await api.signGuestbook(post("x".repeat(5000)))).status, 413);
  assert.equal(
    (await api.signGuestbook(post({ text: "hi" }, { "sec-fetch-site": "cross-site" }))).status,
    403
  );
  assert.equal(
    (await api.signGuestbook(post({ text: "hi" }, { "content-type": "text/plain" }))).status,
    415
  );
  assert.equal(lists.get(KEYS.guestbook), undefined);
  assert.equal(refusal("Sam", "Lovely site. Climbed Scafell Pike e.g. twice, 10.5 hours!"), null);
});

test("a board keeps each player's best, highest first", async () => {
  const { store } = fake();
  const api = make(store);
  const add = async (who: string, score: unknown, game = "peak-bagger") =>
    api.addScore(post({ game, who, score }));
  await add("abc", 100);
  await add("ABC", 50);
  const res = await add("XYZ", 300);
  assert.deepEqual(((await res.json()) as { boards: { all: unknown } }).boards.all, [
    { who: "XYZ", score: 300 },
    { who: "ABC", score: 100 },
  ]);
  for (const bad of [0, -1, 1.5, 1e9, "9", null]) assert.equal((await add("ABC", bad)).status, 400);
  assert.equal((await add("ABC", 5, "toString")).status, 400);
  assert.equal((await add("TOOLONG", 5)).status, 400);
});

test("the week's board starts again on Monday and remembers who won", async () => {
  let now = Date.UTC(2026, 11, 27, 23, 59); // Sunday
  const api = make(fake().store, () => now);
  const add = async (who: string, score: number) => {
    const res = await api.addScore(post({ game: "patterns", who, score }));
    return ((await res.json()) as { boards: { week: unknown; all: unknown; champion: unknown } })
      .boards;
  };
  await add("ANN", 90);
  assert.equal((await add("BOB", 40)).champion, null);
  now += 60_000;
  assert.deepEqual(await add("BOB", 50), {
    week: [{ who: "BOB", score: 50 }],
    all: [
      { who: "ANN", score: 90 },
      { who: "BOB", score: 50 },
    ],
    champion: { who: "ANN", score: 90 },
  });
  assert.equal(weekOf(Date.UTC(2026, 11, 21)), "2026-12-21");
  assert.equal(weekOf(Date.UTC(2027, 0, 3)), "2026-12-28");
  assert.equal(weekOf(Date.UTC(2027, 0, 3), 1), "2026-12-21");
});

test("online counts each network once and forgets the ones that leave", async () => {
  let now = 1_000_000_000;
  const { store } = fake();
  const api = make(store, () => now);
  const here = async (ip: string) =>
    ((await (await api.here(post({}, { "x-real-ip": ip }))).json()) as { online: number }).online;
  assert.equal(await here("203.0.113.1"), 1);
  assert.equal(await here("203.0.113.1"), 1);
  assert.equal(await here("203.0.113.2"), 2);
  now += 100_000;
  assert.equal(await here("203.0.113.2"), 2);
  now += 100_000;
  assert.equal(await here("203.0.113.2"), 1);
  assert.equal((await api.here(post({}, { "sec-fetch-site": "cross-site" }))).status, 403);
  assert.equal(((await (await make(null).here(post({}))).json()) as { online: number }).online, 0);
});

test("only known things are counted", async () => {
  const api = make(fake().store);
  await api.addCount(post({ name: "like:first-post" }));
  await api.addCount(post({ name: "cat" }));
  for (const name of ["like:nope", "secret:nope", "__proto__", 3])
    assert.equal((await api.addCount(post({ name }))).status, 400);
  const { counts } = (await (await api.readCounts()).json()) as { counts: Record<string, number> };
  assert.equal(counts["like:first-post"], 1);
  assert.equal(counts.cat, 1);
  assert.equal(counts.visitors, 0);
});

test("with no store, or a broken one, reads are empty and writes say so", async () => {
  const broken = new Proxy({} as Store, {
    get: () => () => {
      throw new Error("down");
    },
  });
  for (const store of [null, broken]) {
    const api = make(store);
    const res = await api.readGuestbook();
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { entries: [], persisted: false });
    assert.equal((await api.signGuestbook(post({ text: "hi" }))).status, 503);
  }
});

test("the rules match the games, and tidy what they're given", () => {
  assert.deepEqual(Object.keys(CEILINGS).sort(), [...CARTS, HIDDEN_CART].map((c) => c.id).sort());
  assert.equal(clean("👍👍👍", 2), "👍👍");
  assert.equal(clean(42, 5), "");
  assert.equal(initials("a1b"), "A1B");
  assert.equal(initials("kkk"), null);
  assert.equal(networkOf("2001:db8::1"), networkOf("2001:db8:0:0:9::2"));
  assert.equal(networkOf("::ffff:1.2.3.4"), "1.2.3.4");
});
