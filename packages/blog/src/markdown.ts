import type { Element, Root, RootContent } from "hast";
import rehypeHighlight from "rehype-highlight";
import rehypeSlug from "rehype-slug";
import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { figureAsText, parseFigure, renderFigure } from "./figure.ts";

export type Heading = { depth: number; id: string; text: string };
export type Rendered = { html: string; headings: Heading[] };

const textOf = (node: RootContent | Root): string =>
  node.type === "text" ? node.value : "children" in node ? node.children.map(textOf).join("") : "";

const isExternal = (href: unknown) => typeof href === "string" && /^https?:\/\//.test(href);

/** Site-specific tweaks on the HTML tree, shared by the blog and the editor
 *  preview so both render the same thing:
 *   - the page title is the only <h1>, so a `#` in a post becomes an <h2>
 *   - headings get a self-link, tables a scroll wrapper, images lazy loading
 *   - external links open safely in a new tab. */
function rehypeBlog(headings: Heading[]) {
  const walk = (node: Root | Element) => {
    node.children = node.children.map((child) => {
      if (child.type !== "element") return child;
      walk(child);

      if (child.tagName === "h1") child.tagName = "h2";
      if (/^h[2-4]$/.test(child.tagName) && typeof child.properties.id === "string") {
        const id = child.properties.id;
        if (id !== "footnote-label") {
          headings.push({ depth: Number(child.tagName[1]), id, text: textOf(child) });
          child.children.push({
            type: "element",
            tagName: "a",
            properties: {
              className: ["blog-anchor"],
              href: `#${id}`,
              ariaLabel: "Link to this section",
            },
            children: [{ type: "text", value: "#" }],
          });
        }
      }
      if (child.tagName === "img") {
        child.properties.loading = "lazy";
        child.properties.decoding = "async";
      }
      if (child.tagName === "a" && isExternal(child.properties.href)) {
        child.properties.target = "_blank";
        child.properties.rel = ["noopener", "noreferrer"];
      }
      if (child.tagName === "table") {
        return {
          type: "element",
          tagName: "div",
          properties: {
            className: ["blog-table"],
            tabIndex: 0,
            role: "region",
            ariaLabel: "Table",
          },
          children: [child],
        } satisfies Element;
      }
      return child;
    });
  };
  return (tree: Root) => walk(tree);
}

/** ```figure fences → the drawn figure. With `mark`, each one also carries where
 *  it came from in the source (`data-at="start-end"`), so the editor can open it.
 *  With `asText`, its caption and description instead: for feed readers, which
 *  have none of the CSS that draws it. */
function rehypeFigures(mark: boolean, asText: boolean) {
  const walk = (node: Root | Element) => {
    node.children = (node.children as RootContent[]).map((child) => {
      if (child.type !== "element") return child;
      const code = child.tagName === "pre" ? child.children[0] : undefined;
      const lang = code?.type === "element" ? code.properties.className : undefined;
      if (!code || !Array.isArray(lang) || !lang.includes("language-figure")) {
        walk(child);
        return child;
      }
      const at = child.position;
      const attrs = mark && at ? ` data-at="${at.start.offset}-${at.end.offset}"` : "";
      const figure = parseFigure(textOf(code));
      return {
        type: "raw",
        // Safe as raw HTML: figure.ts escapes every string it is given.
        value: figure
          ? asText
            ? figureAsText(figure)
            : renderFigure(figure, attrs)
          : `<div class="fig fig--broken"${attrs}>This figure’s data is not valid.</div>`,
      } as unknown as RootContent;
    }) as Element["children"];
  };
  return (tree: Root) => walk(tree);
}

/** Markdown → HTML. GFM (tables, task lists, strikethrough, footnotes, autolinks),
 *  syntax highlighting and heading ids. Raw HTML in the source is dropped: posts
 *  are Markdown, images/GIFs are plain `![alt](/blog/...)`, and figures are data. */
export async function renderMarkdown(
  source: string,
  { markFigures = false, figuresAsText = false } = {}
): Promise<Rendered> {
  const headings: Heading[] = [];
  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype)
    .use(rehypeSlug)
    .use(() => rehypeFigures(markFigures, figuresAsText))
    .use(rehypeHighlight, { detect: false })
    .use(() => rehypeBlog(headings))
    // Only our own figures get this far as raw HTML: remark-rehype dropped the source's.
    .use(rehypeStringify, { allowDangerousHtml: true })
    .process(source);
  return { html: String(file), headings };
}

const WORDS_PER_MINUTE = 230;

/** Words in the prose (code blocks excluded) and the minutes to read it. */
export function readingTime(markdown: string): { words: number; minutes: number } {
  const prose = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/~~~[\s\S]*?~~~/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~|-]+/g, " ");
  const words = prose.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  return { words, minutes: Math.max(1, Math.ceil(words / WORDS_PER_MINUTE)) };
}
