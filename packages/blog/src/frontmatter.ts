/**
 * Frontmatter for blog posts: a deliberately tiny YAML subset (scalars, inline
 * `[a, b]` lists and `- item` lists), so there is no YAML dependency and the
 * editor can round-trip exactly what the blog reads. Pure — safe in the browser.
 */

export type PostMeta = {
  title: string;
  description: string;
  /** `YYYY-MM-DD`. */
  date: string;
  tags: string[];
  draft: boolean;
  /** Public path or absolute URL of a cover image, e.g. `/blog/my-post/cover.png`. */
  cover: string | null;
};

type Value = string | boolean | string[];

const unquote = (raw: string): string => {
  const s = raw.trim();
  if (s.startsWith('"') && s.endsWith('"') && s.length >= 2) {
    try {
      return JSON.parse(s) as string;
    } catch {
      return s.slice(1, -1);
    }
  }
  if (s.startsWith("'") && s.endsWith("'") && s.length >= 2)
    return s.slice(1, -1).replace(/''/g, "'");
  return s;
};

/** Splits `a, "b, c", d` on commas that are outside double quotes. */
const splitList = (inner: string): string[] => {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (ch === "\\" && quoted) {
      cur += ch + (inner[++i] ?? "");
      continue;
    }
    if (ch === '"') quoted = !quoted;
    if (ch === "," && !quoted) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map(unquote).filter((s) => s !== "");
};

const scalar = (raw: string): Value => {
  const s = raw.trim();
  if (s === "true") return true;
  if (s === "false") return false;
  if (s.startsWith("[") && s.endsWith("]")) return splitList(s.slice(1, -1));
  return unquote(s);
};

/** Splits `---\nkey: value\n---\nbody` into raw data and the Markdown body. */
export function parseFrontmatter(source: string): { data: Record<string, Value>; body: string } {
  const text = source.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  const match = /^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(text);
  if (!match) return { data: {}, body: text };

  const data: Record<string, Value> = {};
  let listKey: string | null = null;
  for (const line of (match[1] ?? "").split("\n")) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    const item = /^\s+-\s+(.*)$/.exec(line);
    if (item && listKey) {
      const list = data[listKey];
      if (Array.isArray(list)) list.push(unquote(item[1] ?? ""));
      continue;
    }
    const kv = /^([A-Za-z_][\w-]*):(?:\s+(.*)|\s*)$/.exec(line);
    if (!kv) continue;
    const key = kv[1] as string;
    const rest = kv[2] ?? "";
    if (rest.trim() === "") {
      data[key] = [];
      listKey = key;
    } else {
      data[key] = scalar(rest);
      listKey = null;
    }
  }
  return { data, body: text.slice(match[0].length).replace(/^\n+/, "") };
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** True for a real calendar date in `YYYY-MM-DD` form (rejects 2026-02-31). */
export const isIsoDate = (s: string) => {
  if (!DATE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
};

const str = (v: Value | undefined) => (typeof v === "string" ? v : "");

/** Normalises raw frontmatter into `PostMeta`. Returns problems rather than
 *  throwing, so the editor can show them and the blog can fail the build with them. */
export function toMeta(data: Record<string, Value>): { meta: PostMeta; problems: string[] } {
  const problems: string[] = [];
  const title = str(data.title).trim();
  const description = str(data.description).trim();
  const date = str(data.date).trim();
  if (!title) problems.push("title is required");
  // A draft can wait for its description; publishing can't.
  if (!description && data.draft !== true) problems.push("description is required");
  if (!isIsoDate(date)) problems.push("date must be a real YYYY-MM-DD date");

  const rawTags = data.tags;
  const tags = (Array.isArray(rawTags) ? rawTags : typeof rawTags === "string" ? [rawTags] : [])
    .map((t) => t.trim().toLowerCase().replace(/\s+/g, "-"))
    .filter(Boolean);

  return {
    meta: {
      title,
      description,
      date,
      tags: [...new Set(tags)],
      draft: data.draft === true,
      cover: str(data.cover).trim() || null,
    },
    problems,
  };
}

const plain = /^[A-Za-z0-9_][A-Za-z0-9_./-]*$/;
const q = (s: string) => (plain.test(s) && s !== "true" && s !== "false" ? s : JSON.stringify(s));

/** Inverse of `parseFrontmatter` + `toMeta`: what the editor writes to disk. */
export function stringifyPost(meta: PostMeta, body: string): string {
  const lines = [
    `title: ${JSON.stringify(meta.title)}`,
    `description: ${JSON.stringify(meta.description)}`,
    `date: ${meta.date}`,
    `tags: [${meta.tags.map(q).join(", ")}]`,
    `draft: ${meta.draft}`,
  ];
  if (meta.cover) lines.push(`cover: ${q(meta.cover)}`);
  return `---\n${lines.join("\n")}\n---\n\n${body.replace(/^\n+/, "").replace(/\s*$/, "\n")}`;
}
