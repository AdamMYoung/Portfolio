import type { Figure } from "@portfolio/blog/figure";

/** What every window open on a post shares: its unsaved text and details, and
 *  the figure on the builder's canvas. Pure functions, used by both the server
 *  (lib/live-hub.ts) and the page (app/use-live.ts). */

export type Canvas = {
  figure: Figure;
  /** The block in the source it came from, or null for a new figure. */
  range: [number, number] | null;
  unsaved: boolean;
};
type Content = {
  title: string;
  description: string;
  date: string;
  tagsText: string;
  draft: boolean;
  cover: string;
  body: string;
};
export type Doc = Content & { dirty: boolean; canvas: Canvas | null };

export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** One replacement that turns `a` into `b`. */
export type Splice = { at: number; del: number; ins: string };
export function diff(a: string, b: string): Splice {
  const max = Math.min(a.length, b.length);
  let at = 0;
  while (at < max && a[at] === b[at]) at++;
  let tail = 0;
  while (tail < max - at && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  return { at, del: a.length - at - tail, ins: b.slice(at, b.length - tail) };
}
const splice = (s: string, x: Splice) => s.slice(0, x.at) + x.ins + s.slice(x.at + x.del);

/** Where a position ends up once `x` has been applied. */
export const shift = (pos: number, x: Splice) =>
  pos <= x.at
    ? pos
    : pos >= x.at + x.del
      ? pos + x.ins.length - x.del
      : Math.min(pos, x.at + x.ins.length);

/** Both sets of changes to `base`. Where they touch the same words, mine wins. */
export function mergeText(base: string, mine: string, theirs: string): string {
  if (mine === base || mine === theirs) return theirs;
  if (theirs === base) return mine;
  const m = diff(base, mine);
  const t = diff(base, theirs);
  const together = m.at === t.at;
  if (together && !m.del) return splice(theirs, { ...m, at: t.del ? m.at : m.at + t.ins.length });
  if (together && !t.del) return splice(mine, t);
  if (m.at + m.del <= t.at) return splice(theirs, m);
  if (t.at + t.del <= m.at) return splice(mine, t);
  return mine;
}

const FIELDS = ["title", "description", "date", "tagsText", "draft", "cover", "body"] as const;
const content = (d: Doc) => FIELDS.map((k) => d[k]);

/** Three-way merge: field by field, and within the text. */
export function mergeDoc(base: Doc, mine: Doc, theirs: Doc): Doc {
  const pick = <K extends keyof Doc>(k: K): Doc[K] =>
    same(mine[k], base[k]) ? theirs[k] : mine[k];
  const out: Doc = {
    title: pick("title"),
    description: pick("description"),
    date: pick("date"),
    tagsText: pick("tagsText"),
    draft: pick("draft"),
    cover: pick("cover"),
    body: mergeText(base.body, mine.body, theirs.body),
    dirty: pick("dirty"),
    canvas: null,
  };
  // "Saved" is only true of the text that was saved.
  const asMine = same(content(out), content(mine));
  const asTheirs = same(content(out), content(theirs));
  if (!asMine || !asTheirs) out.dirty = asMine ? mine.dirty : asTheirs ? theirs.dirty : true;

  const from = same(mine.canvas, base.canvas) ? theirs : mine;
  if (from.canvas) {
    const moved = diff(from.body, out.body);
    const r = from.canvas.range;
    out.canvas = { ...from.canvas, range: r && [shift(r[0], moved), shift(r[1], moved)] };
  }
  return out;
}
