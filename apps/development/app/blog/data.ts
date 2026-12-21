import path from "node:path";
import { type Post, readPosts, tagsOf } from "@portfolio/blog/posts";
import { SITE_URL } from "../site";

/** Posts are Markdown files in `content/blog/`, images in `public/blog/<slug>/`. */
export const BLOG_DIR = path.join(process.cwd(), "content", "blog");

export const getPosts = () => readPosts(BLOG_DIR);
export const getPost = async (slug: string) => (await getPosts()).find((p) => p.slug === slug);
export const getTags = async () => tagsOf(await getPosts());

export const BLOG_TITLE = "Blog";
export const BLOG_DESCRIPTION =
  "Notes from Adam Young on software engineering: React, Next.js, Python, performance and the odd side project.";

export const postPath = (slug: string) => `/blog/${slug}`;
export const absolute = (p: string) => (/^https?:\/\//.test(p) ? p : `${SITE_URL}${p}`);
export const isoDate = (p: Pick<Post, "date">) => new Date(`${p.date}T00:00:00Z`).toISOString();
