import {
  type Arrow,
  type Block,
  type End,
  type Figure,
  isChart,
  parseFigure,
  serializeFigure,
  WIDTH,
} from "@portfolio/blog/figure";
import { freshId } from "./figure-library.ts";

/** Edits to a figure, as pure functions: the builder is a UI over these. */

export const GRID = 10;
export type Box = { x: number; y: number; w: number; h: number };
export type Point = { x: number; y: number };

const FENCE = "```";
export const toFence = (f: Figure) => `${FENCE}figure\n${serializeFigure(f)}\n${FENCE}`;

/** The ```figure block the cursor is in, if any. */
export function figureAt(
  text: string,
  pos: number
): { start: number; end: number; figure: Figure | null } | null {
  for (const m of text.matchAll(/^```figure[^\n]*\n([\s\S]*?)^```[^\S\n]*$/gm)) {
    const start = m.index;
    const end = start + m[0].length;
    if (pos >= start && pos <= end) return { start, end, figure: parseFigure(m[1] ?? "") };
  }
  return null;
}

export const patch = (f: Figure, id: string, p: Partial<Block>): Figure => ({
  ...f,
  blocks: f.blocks.map((b) => (b.id === id ? ({ ...b, ...p } as Block) : b)),
});

const shift = (e: End, dx: number, dy: number): End =>
  typeof e === "string" ? e : { x: e.x + dx, y: e.y + dy };

/** Moves blocks. An arrow's loose ends move with it; attached ends stay put. */
export const moveBy = (f: Figure, ids: string[], dx: number, dy: number): Figure => ({
  ...f,
  blocks: f.blocks.map((b) => {
    if (!ids.includes(b.id)) return b;
    if (b.kind === "arrow") return { ...b, from: shift(b.from, dx, dy), to: shift(b.to, dx, dy) };
    return { ...b, x: b.x + dx, y: b.y + dy };
  }),
});

/** Removes blocks, and any arrow left pointing at nothing. */
export function remove(f: Figure, ids: string[]): Figure {
  const gone = (e: End) => typeof e === "string" && ids.includes(e);
  return {
    ...f,
    blocks: f.blocks.filter(
      (b) => !ids.includes(b.id) && !(b.kind === "arrow" && (gone(b.from) || gone(b.to)))
    ),
  };
}

/** Copies blocks (with the arrows between them) a little down and right. */
export function duplicate(f: Figure, ids: string[]): { figure: Figure; ids: string[] } {
  const renamed = new Map<string, string>();
  const blocks = [...f.blocks];
  for (const b of f.blocks)
    if (ids.includes(b.id)) {
      const id = freshId(blocks, b.kind);
      renamed.set(b.id, id);
      blocks.push({ ...b, id });
    }
  const made = [...renamed.values()];
  const relink = (e: End) => (typeof e === "string" ? (renamed.get(e) ?? e) : e);
  const next = {
    ...f,
    blocks: blocks.map((b) =>
      made.includes(b.id) && b.kind === "arrow"
        ? { ...b, from: relink(b.from), to: relink(b.to) }
        : b
    ),
  };
  return { figure: moveBy(next, made, 2 * GRID, 2 * GRID), ids: made };
}

export function reorder(f: Figure, ids: string[], to: "front" | "back"): Figure {
  const picked = f.blocks.filter((b) => ids.includes(b.id));
  const rest = f.blocks.filter((b) => !ids.includes(b.id));
  return { ...f, blocks: to === "front" ? [...rest, ...picked] : [...picked, ...rest] };
}

export function boundsOf(f: Figure, ids: string[]): Box | null {
  const bs = f.blocks.filter((b) => ids.includes(b.id) && b.kind !== "arrow");
  if (!bs.length) return null;
  const x = Math.min(...bs.map((b) => b.x));
  const y = Math.min(...bs.map((b) => b.y));
  return {
    x,
    y,
    w: Math.max(...bs.map((b) => b.x + b.w)) - x,
    h: Math.max(...bs.map((b) => b.y + b.h)) - y,
  };
}

export type Guide = { axis: "x" | "y"; at: number };

/** Where a dragged box should settle: lined up with another block's edge or
 *  middle (or the canvas's) when one is close, on the grid otherwise. */
export function snapMove(box: Box, others: Box[], height: number) {
  const REACH = 6;
  const guides: Guide[] = [];
  const along = (axis: "x" | "y") => {
    const size = axis === "x" ? "w" : "h";
    const mine = [0, box[size] / 2, box[size]];
    const lines = [
      (axis === "x" ? WIDTH : height) / 2,
      ...others.flatMap((o) => [o[axis], o[axis] + o[size] / 2, o[axis] + o[size]]),
    ];
    let best: { by: number; at: number } | null = null;
    for (const at of lines)
      for (const m of mine) {
        const by = at - (box[axis] + m);
        if (Math.abs(by) <= REACH && (!best || Math.abs(by) < Math.abs(best.by))) best = { by, at };
      }
    if (best) {
      guides.push({ axis, at: best.at });
      return box[axis] + best.by;
    }
    return Math.round(box[axis] / GRID) * GRID;
  };
  return { x: along("x"), y: along("y"), guides };
}

/** The topmost block under a point. */
export const hit = (f: Figure, p: Point) =>
  [...f.blocks]
    .reverse()
    .find(
      (b) => b.kind !== "arrow" && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h
    );

export const totalTime = (f: Figure) =>
  Math.max(0, ...f.blocks.filter((b) => b.in !== "none").map((b) => b.delay + b.dur));

/** Times everything to appear in turn: along the arrows where there are any
 *  (block, then its arrow, then what it points at), in layer order otherwise. */
export function sequence(f: Figure, gap = 0.15): Figure {
  const at = new Map<string, number>();
  const arrows = f.blocks.filter((b): b is Arrow => b.kind === "arrow");
  const into = (id: string) => arrows.filter((a) => a.to === id && typeof a.from === "string");
  const lengthOf = (b: Block) => (b.in === "none" ? 0 : b.dur);
  const byId = new Map(f.blocks.map((b) => [b.id, b]));
  const visiting = new Set<string>();
  let queue = 0;

  const start = (b: Block): number => {
    const known = at.get(b.id);
    if (known !== undefined) return known;
    visiting.add(b.id);
    let t: number;
    if (b.kind === "arrow") {
      const from = typeof b.from === "string" ? byId.get(b.from) : undefined;
      t = from && !visiting.has(from.id) ? start(from) + lengthOf(from) : queue;
    } else {
      const incoming = into(b.id).filter((a) => !visiting.has(a.id));
      const linked = arrows.some((a) => a.from === b.id || a.to === b.id);
      if (incoming.length) t = Math.max(...incoming.map((a) => start(a) + lengthOf(a) * 0.7));
      else {
        t = queue;
        if (!linked) queue = t + lengthOf(b) + gap;
      }
    }
    visiting.delete(b.id);
    at.set(b.id, t);
    return t;
  };
  for (const b of f.blocks) start(b);
  return {
    ...f,
    blocks: f.blocks.map((b) => ({ ...b, delay: Math.round((at.get(b.id) ?? 0) * 10) / 10 })),
  };
}

/** Rows and columns from the clipboard: a spreadsheet's tabs, or CSV. */
export function parseCells(text: string): string[][] {
  const lines = text.replace(/\r/g, "").replace(/\n+$/, "").split("\n");
  const tab = lines.some((l) => l.includes("\t"));
  return lines.map((l) => l.split(tab ? "\t" : /,(?!\d{3}\b)/).map((c) => c.trim()));
}
export const toNumber = (s: string) => {
  const n = Number(s.replace(/[£$€¥%,\s]/g, ""));
  return s.trim() && Number.isFinite(n) ? n : null;
};

/** What to call a block in the timeline and layer list. */
export function nameOf(f: Figure, b: Block): string {
  const end = (e: End) => {
    const t = typeof e === "string" ? f.blocks.find((x) => x.id === e) : undefined;
    return t ? nameOf(f, t) : "•";
  };
  if (b.kind === "arrow") return `${end(b.from)} → ${end(b.to)}`;
  if (isChart(b)) return b.title || `${b.kind[0]?.toUpperCase()}${b.kind.slice(1)} chart`;
  if (b.kind === "stat") return b.value;
  if (b.kind === "text") return b.text.split("\n")[0] || "Text";
  if (b.kind === "icon") return b.icon;
  if (b.kind === "image") return b.src.split("/").pop() || "Image";
  if (b.kind === "browser" || b.kind === "terminal") return b.title || b.kind;
  return ("label" in b && b.label) || b.kind;
}
