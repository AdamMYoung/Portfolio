import { type Edit, insertBlock, prefixLines, wrap } from "@/lib/edit";
import type { IconName } from "./icons";

type Run = (text: string, start: number, end: number) => Edit;
/** Something that can be added to a post, from the toolbar or the `/` menu. */
export type Tool = {
  id: string;
  name: string;
  /** What it's for, in the `/` menu. */
  hint: string;
  icon: IconName;
  /** Other words the `/` menu finds it by. */
  also?: string;
  /** With Cmd/Ctrl. */
  key?: string;
  /** Where it sits on the toolbar. */
  group: "text" | "add" | "lists" | "more";
  /** Not for the `/` menu: it works on words, not on a new line. */
  words?: boolean;
  /** The edit, or something only the editor can do. */
  run: Run | "image" | "figure";
};

const prefix =
  (p: string | ((i: number) => string)): Run =>
  (t, s, e) =>
    prefixLines(t, s, e, p);
const around =
  (mark: string, sample: string): Run =>
  (t, s, e) =>
    wrap(t, s, e, mark, mark, sample);

const link: Run = (text, start, end) => {
  const words = text.slice(start, end) || "link text";
  const url = "https://";
  const at = start + words.length + 3;
  return {
    text: `${text.slice(0, start)}[${words}](${url})${text.slice(end)}`,
    start: at,
    end: at + url.length,
  };
};
const code: Run = (t, s, e) => {
  const words = t.slice(s, e);
  return insertBlock(t, s, e, `\`\`\`ts\n${words || "code"}\n\`\`\``, 6, words.length || 4);
};
const table: Run = (t, s, e) =>
  insertBlock(
    t,
    s,
    e,
    "| Column | Column |\n| ------ | ------ |\n| Cell   | Cell   |\n",
    2,
    "Column".length
  );
const footnote: Run = (t, _s, e) => {
  const n = (t.match(/\[\^\d+\]:/g)?.length ?? 0) + 1;
  const cited = `${t.slice(0, e)}[^${n}]${t.slice(e)}`;
  const text = `${cited.replace(/\s*$/, "")}\n\n[^${n}]: Footnote text.\n`;
  return { text, start: text.length - "Footnote text.\n".length, end: text.length - 1 };
};

export const TOOLS: Tool[] = [
  {
    id: "h2",
    name: "Heading",
    hint: "Start a new section",
    icon: "heading",
    also: "h2 title section",
    group: "text",
    run: prefix("## "),
  },
  {
    id: "h3",
    name: "Sub-heading",
    hint: "A part of a section",
    icon: "subheading",
    also: "h3",
    group: "text",
    run: prefix("### "),
  },
  {
    id: "bold",
    name: "Bold",
    hint: "",
    icon: "bold",
    key: "B",
    group: "text",
    words: true,
    run: around("**", "bold"),
  },
  {
    id: "italic",
    name: "Italic",
    hint: "",
    icon: "italic",
    key: "I",
    group: "text",
    words: true,
    run: around("_", "italic"),
  },
  {
    id: "code",
    name: "Inline code",
    hint: "",
    icon: "code",
    key: "E",
    group: "text",
    words: true,
    run: around("`", "code"),
  },
  {
    id: "link",
    name: "Link",
    hint: "",
    icon: "link",
    key: "K",
    group: "text",
    words: true,
    run: link,
  },
  {
    id: "bullets",
    name: "Bulleted list",
    hint: "Points in no order",
    icon: "bullets",
    also: "unordered ul points",
    group: "lists",
    run: prefix("- "),
  },
  {
    id: "numbers",
    name: "Numbered list",
    hint: "Steps in order",
    icon: "numbers",
    also: "ordered ol steps",
    group: "lists",
    run: prefix((i) => `${i + 1}. `),
  },
  {
    id: "quote",
    name: "Quote",
    hint: "Someone else's words, or an aside",
    icon: "quote",
    also: "blockquote callout",
    group: "lists",
    run: prefix("> "),
  },
  {
    id: "image",
    name: "Image or GIF",
    hint: "Or drag one in, or paste it",
    icon: "image",
    also: "picture photo upload",
    group: "add",
    run: "image",
  },
  {
    id: "figure",
    name: "Figure",
    hint: "A chart, diagram or animation",
    icon: "figure",
    also: "chart diagram graph infrastructure flow",
    group: "add",
    run: "figure",
  },
  {
    id: "block",
    name: "Code block",
    hint: "Several lines, coloured by language",
    icon: "block",
    also: "snippet pre terminal",
    group: "add",
    run: code,
  },
  {
    id: "tasks",
    name: "Task list",
    hint: "Boxes to tick",
    icon: "tasks",
    also: "todo checkbox",
    group: "more",
    run: prefix("- [ ] "),
  },
  {
    id: "table",
    name: "Table",
    hint: "Rows and columns",
    icon: "table",
    also: "grid",
    group: "more",
    run: table,
  },
  {
    id: "rule",
    name: "Divider",
    hint: "A line between two parts",
    icon: "rule",
    also: "horizontal rule hr separator",
    group: "more",
    run: (t, s, e) => insertBlock(t, s, e, "---\n\n", 5),
  },
  {
    id: "footnote",
    name: "Footnote",
    hint: "A note at the end of the post",
    icon: "footnote",
    also: "reference citation",
    group: "more",
    words: true,
    run: footnote,
  },
  {
    id: "strike",
    name: "Strikethrough",
    hint: "",
    icon: "strike",
    group: "more",
    words: true,
    run: around("~~", "struck"),
  },
];

/** The `/` menu's list for what's been typed so far, best match first. */
export function findTools(query: string): Tool[] {
  const q = query.toLowerCase();
  const rank = (t: Tool) =>
    t.name.toLowerCase().startsWith(q) || t.id === q
      ? 0
      : `${t.name} ${t.also ?? ""}`
            .toLowerCase()
            .split(/\s+/)
            .some((w) => w.startsWith(q))
        ? 1
        : 2;
  return TOOLS.filter((t) => !t.words && rank(t) < 2).sort((a, b) => rank(a) - rank(b));
}
