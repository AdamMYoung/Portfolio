import { readFile } from "node:fs/promises";
import path from "node:path";

/** Reads a file from `content/` (the MDX pages and projects). */
export const source = (file: string) => readFile(path.join(process.cwd(), "content", file), "utf8");

/** MDX → plain markdown: drop the meta export, flatten the bits of JSX
 *  careers.mdx uses (year line, stack list). */
export const toMarkdown = (mdx: string) =>
  mdx
    .replace(/^export const meta = \{[\s\S]*?\n\};\n/m, "")
    .replace(/^<\/?section[^>]*>\n\n?/gm, "")
    .replace(/<p[^>]*>([\s\S]*?)<\/p>/g, "_$1_")
    .replace(
      /<ul[^>]*>([\s\S]*?)<\/ul>/g,
      (_, items: string) =>
        `Stack: ${[...items.matchAll(/<li>(.*?)<\/li>/g)].map((m) => m[1]).join(", ")}`
    )
    .trim();
