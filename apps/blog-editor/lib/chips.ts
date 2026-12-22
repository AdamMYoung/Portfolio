import { figuresIn } from "./figure-ops.ts";

/** The source as it's shown for editing: each ```figure block, which can be a
 *  hundred lines of JSON, stands as one short line (a chip). The post itself is
 *  never changed by this. Positions convert both ways. */

type Chip = { start: number; end: number; bodyStart: number; bodyEnd: number };
export type View = { text: string; chips: Chip[]; fences: Map<string, string> };

const OPEN = "⟦";
const SHUT = "⟧";
const name = (caption: string, n: number) => {
  const c = caption.replace(/[\s⟦⟧]+/g, " ").trim();
  const short = [...c].length > 60 ? `${[...c].slice(0, 59).join("").trimEnd()}…` : c;
  return `${OPEN}📊 Figure${n > 1 ? ` ${n}` : ""}${short ? `: ${short}` : ""}${SHUT}`;
};

/** A block whose JSON is broken stays open, so that it can be mended. */
export function collapse(body: string): View {
  const fences = new Map<string, string>();
  const chips: Chip[] = [];
  let text = "";
  let at = 0;
  for (const f of figuresIn(body)) {
    if (!f.figure) continue;
    const fence = body.slice(f.start, f.end);
    let n = 1;
    let chip = name(f.figure.caption, n);
    while (fences.has(chip) && fences.get(chip) !== fence) chip = name(f.figure.caption, ++n);
    fences.set(chip, fence);
    text += body.slice(at, f.start);
    chips.push({
      start: text.length,
      end: text.length + chip.length,
      bodyStart: f.start,
      bodyEnd: f.end,
    });
    text += chip;
    at = f.end;
  }
  return { text: text + body.slice(at), chips, fences };
}

/** The whole source, nothing collapsed. */
export const plain = (body: string): View => ({ text: body, chips: [], fences: new Map() });

export function toBody(v: View, pos: number): number {
  let by = 0;
  for (const c of v.chips) {
    if (pos < c.end) return pos > c.start ? c.bodyStart : pos + by;
    by = c.bodyEnd - c.end;
  }
  return pos + by;
}
export function toView(v: View, pos: number): number {
  let by = 0;
  for (const c of v.chips) {
    if (pos <= c.bodyStart) return pos - by;
    if (pos < c.bodyEnd) return c.end;
    by = c.bodyEnd - c.end;
  }
  return pos - by;
}

/** The post after an edit in the view, with the cursor's place in it. `known` is
 *  every chip seen so far, so undoing a deletion brings the figure back. */
export function edited(
  before: View,
  after: string,
  cursor: number,
  known: Map<string, string>
): { body: string; cursor: number } {
  const chipsIn = (s: string) => [...s.matchAll(/⟦📊[^⟦⟧\n]*⟧/g)].filter((m) => known.has(m[0]));
  const strays = (s: string) => {
    let left = s;
    for (const m of chipsIn(s)) left = left.replace(m[0], "");
    return left.match(/[⟦⟧]/g)?.length ?? 0;
  };

  let text = after;
  let at = cursor;
  // Compared by count: part of a chip gone leaves a bracket without its chip.
  if (before.chips.length && strays(after) > strays(before.text)) {
    let from = 0;
    const max = Math.min(before.text.length, after.length);
    while (from < max && before.text[from] === after[from]) from++;
    let tail = 0;
    while (
      tail < max - from &&
      before.text[before.text.length - 1 - tail] === after[after.length - 1 - tail]
    )
      tail++;
    let to = before.text.length - tail;
    const typed = after.slice(from, after.length - tail);
    // Typing inside a chip does nothing; deleting part of one deletes it all.
    if (from === to)
      return { body: expand(before.text, 0, known).body, cursor: toBody(before, from) };
    for (const c of before.chips)
      if (from < c.end && to > c.start) {
        from = Math.min(from, c.start);
        to = Math.max(to, c.end);
      }
    text = before.text.slice(0, from) + typed + before.text.slice(to);
    at = from + typed.length;
  }
  return expand(text, at, known);
}

/** Chips back to blocks, each kept on lines of its own (or it isn't a block). */
function expand(text: string, cursor: number, known: Map<string, string>) {
  let body = "";
  let last = 0;
  let at = -1;
  const add = (s: string, from: number) => {
    if (at < 0 && cursor <= from + s.length) at = body.length + Math.max(0, cursor - from);
    body += s;
  };
  for (const m of text.matchAll(/⟦📊[^⟦⟧\n]*⟧/g)) {
    const fence = known.get(m[0]);
    if (!fence) continue;
    add(text.slice(last, m.index), last);
    const pad = body && !body.endsWith("\n") ? "\n\n" : "";
    body += pad + fence;
    last = m.index + m[0].length;
    // Just after the chip, or inside it.
    if (at < 0 && cursor <= last) at = body.length;
    if (/^[^\S\n]*[^\s]/.test(text.slice(last))) body += "\n\n";
  }
  add(text.slice(last), last);
  return { body, cursor: at < 0 ? body.length : at };
}
