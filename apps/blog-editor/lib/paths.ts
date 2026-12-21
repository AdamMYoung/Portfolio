import path from "node:path";

/** The blog this editor writes to: apps/development. `next dev` runs with
 *  apps/blog-editor as the working directory. */
const DEV_APP = path.resolve(process.cwd(), "..", "development");

export const CONTENT_DIR = path.join(DEV_APP, "content", "blog");
export const IMAGES_DIR = path.join(DEV_APP, "public", "blog");

export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** `base`/`parts` joined, or null if it would escape `base`. */
export function safeJoin(base: string, ...parts: string[]): string | null {
  const full = path.resolve(base, ...parts);
  return full === base || full.startsWith(base + path.sep) ? full : null;
}

export const IMAGE_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
};

/** `My Photo (1).PNG` → `my-photo-1.png`: safe, URL-friendly, extension kept. */
export function cleanFilename(name: string): string | null {
  const ext = path.extname(name).toLowerCase();
  if (!(ext in IMAGE_TYPES)) return null;
  const stem = path
    .basename(name, path.extname(name))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${stem || "image"}${ext}`;
}
