import type { Edit } from "./edit.ts";

/** What a key does beyond typing itself, as pure functions over (text, selection).
 *  Null means nothing special: let the browser do it. */

const inCode = (text: string, pos: number) =>
  (text.slice(0, pos).match(/^\s{0,3}(```|~~~)/gm)?.length ?? 0) % 2 === 1;
const lineStart = (text: string, pos: number) => text.lastIndexOf("\n", pos - 1) + 1;
const lineEnd = (text: string, pos: number) => {
  const nl = text.indexOf("\n", pos);
  return nl === -1 ? text.length : nl;
};
const ITEM = /^(\s*)(?:([-*+])|(\d+)([.)]))(\s+)(\[[ xX]\]\s+)?/;

/** Enter carries a list or quote on; on an empty item it ends it. */
export function enter(text: string, start: number, end: number): Edit | null {
  if (start !== end || inCode(text, start)) return null;
  const from = lineStart(text, start);
  const line = text.slice(from, lineEnd(text, start));
  const item = ITEM.exec(line);
  const quote = item ? null : /^\s*(?:>\s?)+/.exec(line);
  const lead = (item ?? quote)?.[0];
  if (!lead || start < from + lead.length) return null;
  if (!line.slice(lead.length).trim()) {
    const out = text.slice(0, from) + text.slice(from + line.length);
    return { text: out, start: from, end: from };
  }
  const next = item
    ? `${item[1]}${item[2] ?? `${Number(item[3]) + 1}${item[4]}`}${item[5]}${item[6] ? "[ ] " : ""}`
    : lead;
  const at = start + 1 + next.length;
  return { text: `${text.slice(0, start)}\n${next}${text.slice(start)}`, start: at, end: at };
}

/** Tab nests list items (Shift+Tab un-nests); in code it's two spaces. Anywhere
 *  else it's left alone, so the keyboard can still leave the text. */
export function tab(text: string, start: number, end: number, back: boolean): Edit | null {
  const from = lineStart(text, start);
  const to = lineEnd(text, end);
  const lines = text.slice(from, to).split("\n");
  const code = inCode(text, start);
  if (!code && !lines.every((l) => ITEM.test(l) || !l.trim())) return null;
  if (code && start === end && !back)
    return {
      text: `${text.slice(0, start)}  ${text.slice(end)}`,
      start: start + 2,
      end: start + 2,
    };
  const pad = !code && /^\s*\d/.test(lines[0] ?? "") ? 3 : 2;
  let first = 0;
  let all = 0;
  const next = lines.map((l, i) => {
    const by = back ? -Math.min(pad, l.length - l.trimStart().length) : l.trim() ? pad : 0;
    if (!i) first = by;
    all += by;
    return by < 0 ? l.slice(-by) : " ".repeat(by) + l;
  });
  return {
    text: text.slice(0, from) + next.join("\n") + text.slice(to),
    start: Math.max(from, start + first),
    end: Math.max(from, end + all),
  };
}

/** A web address pasted over some words makes them a link. */
export function pasteLink(text: string, start: number, end: number, clip: string): Edit | null {
  const url = clip.trim();
  const words = text.slice(start, end);
  if (!/^https?:\/\/\S+$/.test(url) || !words.trim() || /\n|^https?:\/\//.test(words)) return null;
  const out = `[${words}](${url})`;
  const at = start + out.length;
  return { text: text.slice(0, start) + out + text.slice(end), start: at, end: at };
}

/** A formatting character typed over some words goes round them. */
export function surround(text: string, start: number, end: number, key: string): Edit | null {
  const words = text.slice(start, end);
  if (!/^[*_`]$/.test(key) || !words.trim() || words.includes("\n")) return null;
  return {
    text: text.slice(0, start) + key + words + key + text.slice(end),
    start: start + 1,
    end: end + 1,
  };
}

/** `/` at the start of a line, and what's been typed after it. */
export function slashAt(text: string, pos: number): { from: number; query: string } | null {
  const from = lineStart(text, pos);
  const m = /^\s*\/([\p{L}\p{N}-]*)$/u.exec(text.slice(from, pos));
  if (!m || inCode(text, pos) || text.slice(pos, lineEnd(text, pos)).trim()) return null;
  return { from, query: m[1] ?? "" };
}
