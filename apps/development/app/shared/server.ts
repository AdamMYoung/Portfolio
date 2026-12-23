import { Redis } from "@upstash/redis";
import { createState } from "./state";

/** The only thing that talks to Redis, and only from app/api. The variables have
 *  no NEXT_PUBLIC_ prefix, so they never reach the browser. Vercel's Upstash
 *  integration sets the KV_* names, Upstash itself the UPSTASH_* ones. */
const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

export const state = createState({
  store: url && token ? new Redis({ url, token, enableTelemetry: false }) : null,
  secret: token ?? "",
  // Set at build time by next.config.mjs, from the files in content/blog.
  posts: (process.env.BLOG_SLUGS ?? "").split(",").filter(Boolean),
});
