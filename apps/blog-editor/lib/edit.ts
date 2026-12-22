/** Text edits for the toolbar, as pure functions over (text, selection). */

export type Edit = { text: string; start: number; end: number };

/** Wraps the selection in `before`/`after`; with nothing selected, inserts
 *  `placeholder` between them and selects it. Wrapping already-wrapped text unwraps it. */
export function wrap(
  text: string,
  start: number,
  end: number,
  before: string,
  after = before,
  placeholder = "text"
): Edit {
  const sel = text.slice(start, end);
  const outerBefore = text.slice(start - before.length, start);
  const outerAfter = text.slice(end, end + after.length);
  if (sel && outerBefore === before && outerAfter === after) {
    return {
      text: text.slice(0, start - before.length) + sel + text.slice(end + after.length),
      start: start - before.length,
      end: end - before.length,
    };
  }
  const inner = sel || placeholder;
  return {
    text: text.slice(0, start) + before + inner + after + text.slice(end),
    start: start + before.length,
    end: start + before.length + inner.length,
  };
}

/** What a line can start with; choosing one swaps it for another. */
const STARTS = /^(?:#{1,6}\s+|(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?|>\s?)/;

/** Starts the selected lines with `prefix` (or the generator's result per line);
 *  if every selected line already has it, removes it. */
export function prefixLines(
  text: string,
  start: number,
  end: number,
  prefix: string | ((i: number) => string)
): Edit {
  const from = text.lastIndexOf("\n", start - 1) + 1;
  const nl = text.indexOf("\n", end);
  const to = nl === -1 ? text.length : nl;
  const lines = text.slice(from, to).split("\n");
  const pf = (i: number) => (typeof prefix === "string" ? prefix : prefix(i));
  const has = lines.every((l, i) => l.startsWith(pf(i)) && STARTS.exec(l)?.[0] === pf(i));
  const next = lines
    .map((l, i) => (has ? l.slice(pf(i).length) : pf(i) + l.replace(STARTS, "")))
    .join("\n");
  const out = text.slice(0, from) + next + text.slice(to);
  if (start !== end) return { text: out, start: from, end: from + next.length };
  // Nothing was selected: the cursor stays where it was in the words.
  const at = Math.max(from, from + next.length - (to - start));
  return { text: out, start: at, end: at };
}

/** Inserts a block on its own lines at the cursor (blank line before and after). */
export function insertBlock(
  text: string,
  start: number,
  end: number,
  block: string,
  selectFrom = 0,
  selectLen = 0
): Edit {
  const before = text.slice(0, start);
  const after = text.slice(end);
  const lead =
    before === "" || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
  const trail =
    after === "" || after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : "\n\n";
  const at = before.length + lead.length;
  return {
    text: before + lead + block + trail + after,
    start: at + selectFrom,
    end: at + selectFrom + selectLen,
  };
}

/** `Hello World.gif` → `Hello World`: a starting point for alt text. */
export const altFromFilename = (name: string) =>
  name
    .replace(/\.[^.]+$/, "")
    .replace(/[-_]+/g, " ")
    .trim();

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
