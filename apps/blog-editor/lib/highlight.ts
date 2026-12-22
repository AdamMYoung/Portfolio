/** Markdown, coloured in as it's written. Splits the source into pieces with a
 *  kind each; put back together they are exactly the source, since the pieces
 *  are drawn right behind the text being typed (see app/source-pane.tsx). */

export type Kind =
  | "text"
  | "mark" // the Markdown characters themselves
  | "heading"
  | "strong"
  | "em"
  | "strike"
  | "code"
  | "link"
  | "url"
  | "quote"
  | "chip"; // a folded figure (lib/chips.ts)
export type Piece = { kind: Kind; text: string };

const INLINE =
  /(?<chip>⟦📊[^⟦⟧\n]*⟧)|(?<code>`[^`\n]+`)|(?<link>!?\[[^\]\n]*\]\([^)\n]*\))|(?<note>\[\^[^\]\n]+\]:?)|(?<strong>\*\*(?=\S)[^\n]*?\S\*\*|__(?=\S)[^\n]*?\S__)|(?<strike>~~(?=\S)[^\n]*?\S~~)|(?<em>\*(?![\s*])[^*\n]*?[^\s*]\*|(?<![\w_])_(?![\s_])[^_\n]*?[^\s_]_(?!\w))|(?<url>https?:\/\/[^\s)>\]]*[^\s)>\].,;:!?])/gu;

function inline(s: string, plain: Kind, out: Piece[]) {
  let last = 0;
  const push = (kind: Kind, text: string) => text && out.push({ kind, text });
  for (const m of s.matchAll(INLINE)) {
    push(plain, s.slice(last, m.index));
    const g = m.groups ?? {};
    const t = m[0];
    const wrapped = (n: number, kind: Kind) => {
      push("mark", t.slice(0, n));
      push(kind, t.slice(n, -n));
      push("mark", t.slice(-n));
    };
    if (g.chip) push("chip", t);
    else if (g.code) wrapped(1, "code");
    else if (g.strong) wrapped(2, "strong");
    else if (g.strike) wrapped(2, "strike");
    else if (g.em) wrapped(1, "em");
    else if (g.note) push("link", t);
    else if (g.url) push("url", t);
    else {
      const open = t.indexOf("[") + 1;
      const shut = t.indexOf("](", open);
      push("mark", t.slice(0, open));
      push("link", t.slice(open, shut));
      push("mark", t.slice(shut, shut + 2));
      push("url", t.slice(shut + 2, -1));
      push("mark", ")");
    }
    last = m.index + t.length;
  }
  push(plain, s.slice(last));
}

export function highlight(source: string): Piece[] {
  const out: Piece[] = [];
  let fence = "";
  const lines = source.split("\n");
  lines.forEach((line, i) => {
    const end = i < lines.length - 1 ? "\n" : "";
    const tick = /^\s{0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence || tick) {
      const shuts = fence && tick?.startsWith(fence) && !line.trim().slice(tick.length);
      out.push({ kind: tick && (!fence || shuts) ? "mark" : "code", text: line + end });
      if (!fence && tick) fence = tick;
      else if (shuts) fence = "";
      return;
    }
    const m =
      /^(?<h>#{1,6}\s+)|^(?<q>\s*(?:>\s?)+)|^(?<l>\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?)|^(?<r>\s*(?:-{3,}|\*{3,}|_{3,})\s*)$/.exec(
        line
      );
    const lead = m?.[0] ?? "";
    if (lead) out.push({ kind: "mark", text: lead });
    inline(
      line.slice(lead.length),
      m?.groups?.h ? "heading" : m?.groups?.q ? "quote" : "text",
      out
    );
    if (end) out.push({ kind: "text", text: end });
  });
  return out;
}

export type Heading = { level: number; text: string; at: number };
/** The headings, and where each starts. `#` counts as `##`: see markdown.ts. */
export function headingsOf(source: string): Heading[] {
  const out: Heading[] = [];
  let at = 0;
  let fence = "";
  for (const line of source.split("\n")) {
    const tick = /^\s{0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (tick && !fence) fence = tick;
    else if (tick && fence && tick.startsWith(fence)) fence = "";
    else if (!fence) {
      const m = /^(#{1,4})\s+(.+?)\s*#*$/.exec(line);
      if (m?.[1] && m[2])
        out.push({
          level: Math.max(2, m[1].length),
          text: m[2].replace(/[*_`~]|\[([^\]]*)\]\([^)]*\)/g, "$1"),
          at,
        });
    }
    at += line.length + 1;
  }
  return out;
}
