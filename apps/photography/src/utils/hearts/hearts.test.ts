/** Run with `yarn workspace photography test`. */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { NextApiRequest, NextApiResponse } from "next";

import {
  cachedPhotos,
  createHeartsHandler,
  type HeartStore,
  KEY,
  LIMIT,
  networkOf,
} from "./hearts.ts";

const PHOTO = "https://images.example/one two.jpg";

const fakeStore = (hearts: Record<string, number> = {}) => {
  const counters = new Map<string, number>();
  const expiries = new Map<string, number>();
  const store: HeartStore = {
    async hincrby(_key, field, by) {
      hearts[field] = (hearts[field] ?? 0) + by;
      return hearts[field];
    },
    async hmget(key, ...fields) {
      assert.equal(key, KEY);
      return Object.fromEntries(fields.map((f) => [f, hearts[f] ?? null]));
    },
    multi() {
      const ops: (() => unknown)[] = [];
      return {
        set(key, value, { ex }) {
          ops.push(() => {
            if (!counters.has(key)) {
              counters.set(key, value);
              expiries.set(key, ex);
            }
          });
        },
        incr(key) {
          ops.push(() => {
            counters.set(key, (counters.get(key) ?? 0) + 1);
            return counters.get(key);
          });
        },
        async exec() {
          return ops.map((op) => op());
        },
      };
    },
  };
  return { store, hearts, counters, expiries };
};

const call = async (
  handler: ReturnType<typeof createHeartsHandler>,
  method: string,
  body?: unknown,
  ip = "203.0.113.7"
) => {
  const res = {
    code: 0,
    body: undefined as { count?: number; hearts?: object; persisted?: boolean } | undefined,
    headers: {} as Record<string, string>,
    setHeader(name: string, value: string) {
      this.headers[name] = value;
    },
    status(code: number) {
      this.code = code;
      return this;
    },
    json(value: { count?: number; hearts?: object; persisted?: boolean }) {
      this.body = value;
      return this;
    },
  };
  const req = { method, body, headers: { "x-real-ip": ip }, socket: {} };
  await handler(req as unknown as NextApiRequest, res as unknown as NextApiResponse);
  return res;
};

const photos = async () => new Set([PHOTO]);
const setup = (stored?: Record<string, number>) => {
  const fake = fakeStore(stored);
  return { ...fake, handler: createHeartsHandler({ store: fake.store, photos, secret: "s" }) };
};

test("a real photo keeps counting from its stored total", async () => {
  const { handler } = setup({ [PHOTO]: 4 });
  const res = await call(handler, "POST", { path: PHOTO });
  assert.equal(res.code, 200);
  assert.equal(res.body?.count, 5);
});

test("anything that isn't a photo is refused and not stored", async () => {
  const { handler, hearts } = setup();
  for (const path of ["nonsense", `${PHOTO}?x=1`]) {
    assert.equal((await call(handler, "POST", { path })).code, 404);
  }
  assert.equal((await call(handler, "POST", {})).code, 400);
  assert.deepEqual(hearts, {});
});

test("GET sends only known photos", async () => {
  const { handler } = setup({ [PHOTO]: 2, junk: 99 });
  assert.deepEqual((await call(handler, "GET")).body?.hearts, { [PHOTO]: 2 });
});

test("only GET and POST are allowed", async () => {
  const { handler } = setup();
  for (const method of ["DELETE", "PUT", "HEAD"]) {
    const res = await call(handler, method);
    assert.equal(res.code, 405);
    assert.equal(res.headers.Allow, "GET, POST");
  }
});

test("POSTs are limited per network, without storing the address", async () => {
  const { handler, counters, expiries } = setup();
  for (let i = 0; i < LIMIT; i++) {
    assert.equal((await call(handler, "POST", { path: PHOTO }, "2001:db8:1:2::1")).code, 200);
  }
  assert.equal((await call(handler, "POST", { path: PHOTO }, "2001:db8:1:2::ffff")).code, 429);
  assert.equal((await call(handler, "POST", { path: PHOTO }, "2001:db8:1:3::1")).code, 200);
  for (const key of counters.keys()) assert.doesNotMatch(key, /2001|db8/);
  assert.ok([...expiries.values()].every((ex) => ex > 0 && ex <= 60));
});

test("a broken limiter doesn't stop hearts", async () => {
  const fake = fakeStore();
  fake.store.multi = () => {
    throw new Error("down");
  };
  const handler = createHeartsHandler({ store: fake.store, photos, secret: "s" });
  assert.equal((await call(handler, "POST", { path: PHOTO })).code, 200);
});

test("nothing is written when the photo list can't be read", async () => {
  const fake = fakeStore();
  const handler = createHeartsHandler({
    store: fake.store,
    photos: () => Promise.reject(new Error("down")),
    secret: "s",
  });
  assert.equal((await call(handler, "POST", { path: PHOTO })).body?.persisted, false);
  assert.deepEqual(fake.hearts, {});
});

test("the bucket is listed once per ten minutes, and failures are retried", async () => {
  let calls = 0;
  let time = 0;
  let fail = true;
  const list = cachedPhotos(
    async () => {
      calls++;
      if (fail) throw new Error("down");
      return [PHOTO];
    },
    () => time
  );
  await assert.rejects(list());
  fail = false;
  assert.ok((await list()).has(PHOTO));
  await list();
  assert.equal(calls, 2);
  time = 10 * 60 * 1000;
  await list();
  assert.equal(calls, 3);
});

test("networkOf", () => {
  assert.equal(networkOf("203.0.113.7"), "203.0.113.7");
  assert.equal(networkOf("::ffff:203.0.113.7"), "203.0.113.7");
  assert.equal(networkOf("2001:0db8:0001:0002:aaaa:bbbb:cccc:dddd"), "2001:db8:1:2::/64");
  assert.equal(networkOf("2001:db8::1"), "2001:db8:0:0::/64");
});
