import { Redis } from "@upstash/redis";

import { cachedPhotos, createHeartsHandler } from "../../src/utils/hearts/hearts";

// Shared ❤️ tally per photograph, stored in Upstash Redis.
//
// This route is the ONLY thing that talks to Redis — the browser just calls
// GET/POST /api/hearts. The credentials are plain server env vars (no
// NEXT_PUBLIC_ prefix, never imported client-side), so they can't leak into
// the bundle.
//
// Redis.fromEnv() picks up UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN.
// The KV_REST_API_* fallback covers Vercel's Upstash Marketplace integration,
// which sets those names instead. With nothing configured the route reports
// "not persisted" and the client falls back to its own localStorage count.
const redis: Redis | null = (() => {
  try {
    return Redis.fromEnv();
  } catch {
    // fromEnv() throws when the UPSTASH_* vars are absent.
  }
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  return url && token ? new Redis({ url, token }) : null;
})();

export const config = { api: { bodyParser: { sizeLimit: "4kb" } } };

export default createHeartsHandler({
  store: redis,
  // Imported on demand: the module throws if the R2 variables are missing.
  photos: cachedPhotos(async () => {
    const { listPhotoUrls } = await import("../../src/utils/image/AWSImageRepository");
    return listPhotoUrls();
  }),
  // Keys the hash of the caller's network for the rate limit.
  secret: process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "hearts",
});
