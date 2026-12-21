import {
  arrowShape,
  type Block,
  CHARTS,
  COLORS,
  ENTRANCES,
  type Figure,
  GLYPH_NAMES,
  groupTitle,
  inside,
  LOOPS,
  readBlock,
  readFigure,
  SHAPES,
  SIDES,
  WIDTHS,
} from "@portfolio/blog/figure";
import { insert, LIBRARY, TEMPLATES } from "./figure-library.ts";
import { nameOf, type Point, remove, sequence } from "./figure-ops.ts";

/** What an agent needs to draw a figure through the editor's WebMCP tools:
 *  loose data in, a sound figure out, and plain words about what's wrong with
 *  it, since the agent is placing things it can't see. */

type Raw = Record<string, unknown>;
const isObj = (v: unknown): v is Raw => !!v && typeof v === "object" && !Array.isArray(v);

export type Drawn = { figure: Figure; notes: string[] };

/** The library's size and entrance for a kind, for whatever was left out. */
const usual = (r: Raw): Raw => {
  const tiles = LIBRARY.flatMap((g) => g.tiles).map((t) => t.make as Raw);
  const make = tiles.find((t) => t.kind === r.kind) ?? {};
  return Object.fromEntries(
    ["w", "h", "in", "dur"].filter((k) => make[k] !== undefined).map((k) => [k, make[k]])
  );
};

/** One block, with a note for everything that wasn't taken as given. */
function take(raw: unknown, fallbackId: string, notes: string[]): Block | null {
  if (!isObj(raw)) {
    notes.push(`${fallbackId}: not an object, left out.`);
    return null;
  }
  const b = readBlock({ ...usual(raw), ...raw }, fallbackId);
  if (!b) {
    notes.push(`${fallbackId}: there is no kind "${String(raw.kind)}", left out.`);
    return null;
  }
  const got = b as unknown as Raw;
  for (const [k, v] of Object.entries(raw)) {
    if (!(k in got)) notes.push(`${b.id}: "${k}" isn't a field of ${b.kind}, ignored.`);
    else if (typeof v !== "object" && String(got[k]) !== String(v))
      notes.push(
        `${b.id}: ${k} ${JSON.stringify(v)} isn't allowed, used ${JSON.stringify(got[k])}.`
      );
  }
  return b;
}

/** Tall enough for everything, unless a height was asked for. */
const fitHeight = (f: Figure, asked: unknown): Figure =>
  typeof asked === "number"
    ? f
    : (readFigure({
        ...f,
        height: Math.ceil(
          Math.max(0, ...f.blocks.filter((b) => b.kind !== "arrow").map((b) => b.y + b.h)) + 30
        ),
      }) as Figure);

/** A whole figure. Blocks without any timing are brought in one after another. */
export function drawFigure(input: unknown): Drawn | string {
  const r = isObj(input) ? input : {};
  if (!Array.isArray(r.blocks) || !r.blocks.length)
    return "Send `blocks`: a list with at least one block.";
  const notes: string[] = [];
  const blocks = r.blocks.map((b, i) => take(b, `b${i + 1}`, notes)).filter((b) => b !== null);
  let f = readFigure({ ...r, blocks: [] }) as Figure;
  // Boundaries go behind what they surround, whatever order they came in.
  for (const b of blocks) {
    if (f.blocks.some((x) => x.id === b.id))
      notes.push(`"${b.id}" is used twice: ids must be unique, the second was left out.`);
    else f = insert(f, b);
  }
  f = fitHeight(f, r.height);
  if (!r.blocks.some((b) => isObj(b) && "delay" in b)) f = sequence(f);
  return { figure: f, notes };
}

/** Changes to the figure that's open: `remove` ids, `set` fields on blocks by
 *  id (a new id adds a block), and the figure's own fields. */
export function editFigure(f: Figure, input: unknown): Drawn | string {
  const r = isObj(input) ? input : {};
  const notes: string[] = [];
  let next = f;
  if (Array.isArray(r.remove)) {
    const ids = r.remove.map(String);
    for (const id of ids)
      if (!f.blocks.some((b) => b.id === id)) notes.push(`"${id}" isn't in the figure.`);
    next = remove(next, ids);
  }
  for (const raw of Array.isArray(r.set) ? r.set : []) {
    const id = isObj(raw) && typeof raw.id === "string" ? raw.id : "";
    if (!id) {
      notes.push("Every entry in `set` needs an `id`.");
      continue;
    }
    const old = next.blocks.find((b) => b.id === id);
    const fresh = take(raw, id, old ? [] : notes);
    if (!old) {
      if (fresh) next = insert(next, fresh);
      continue;
    }
    const merged = take({ ...old, ...(raw as Raw) }, id, notes);
    if (merged) next = { ...next, blocks: next.blocks.map((b) => (b.id === id ? merged : b)) };
  }
  const own = Object.fromEntries(
    ["width", "height", "background", "caption", "alt"].filter((k) => k in r).map((k) => [k, r[k]])
  );
  next = readFigure({ ...next, ...own }) as Figure;
  // Grow to keep everything in, never shrink a height someone chose.
  if (!("height" in r)) {
    const needed = fitHeight(next, undefined);
    if (needed.height > next.height) next = needed;
  }
  if (r.sequence === true) next = sequence(next);
  return { figure: next, notes };
}

/** Points along a path made by figure.ts (absolute M, L, H, V, C and Q only). */
export function samplePath(d: string, every = 6): Point[] {
  const out: Point[] = [];
  let at: Point = { x: 0, y: 0 };
  for (const m of d.matchAll(/([MLHVCQ])([^MLHVCQ]*)/g)) {
    const n = (m[2] ?? "")
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    const p = (i: number): Point => ({ x: n[i] ?? 0, y: n[i + 1] ?? 0 });
    const cmd = m[1];
    const ctl: Point[] =
      cmd === "C"
        ? [at, p(0), p(2), p(4)]
        : cmd === "Q"
          ? [at, p(0), p(2)]
          : [
              at,
              cmd === "H"
                ? { x: n[0] ?? 0, y: at.y }
                : cmd === "V"
                  ? { x: at.x, y: n[0] ?? 0 }
                  : p(0),
            ];
    const end = ctl.at(-1) as Point;
    if (cmd !== "M") {
      const steps = Math.max(2, Math.ceil(Math.hypot(end.x - at.x, end.y - at.y) / every));
      for (let i = 0; i <= steps; i++) {
        // De Casteljau works for lines and both curves alike.
        let pts = ctl;
        while (pts.length > 1)
          pts = pts.slice(1).map((q, k) => {
            const o = pts[k] as Point;
            return { x: o.x + ((q.x - o.x) * i) / steps, y: o.y + ((q.y - o.y) * i) / steps };
          });
        out.push(pts[0] as Point);
      }
    }
    at = end;
  }
  return out;
}

const within = (p: Point, b: Block, inset = 0) =>
  p.x > b.x + inset && p.x < b.x + b.w - inset && p.y > b.y + inset && p.y < b.y + b.h - inset;

/** Pictures and words can sit wholly inside a window or a box, on purpose. */
const rests = (a: Block, b: Block) =>
  ["icon", "text", "image"].includes(a.kind) &&
  ["browser", "box"].includes(b.kind) &&
  a.x >= b.x &&
  a.y >= b.y &&
  a.x + a.w <= b.x + b.w &&
  a.y + a.h <= b.y + b.h;

/** What would look wrong, in words that say which block and what to do. */
export function checkLayout(f: Figure): string[] {
  const out: string[] = [];
  const solid = f.blocks.filter(
    (b) => b.kind !== "arrow" && b.kind !== "group" && b.kind !== "badge"
  );
  const label = (b: Block) => `"${b.id}" (${nameOf(f, b)})`;

  for (const b of f.blocks) {
    if (b.kind === "arrow") continue;
    if (b.x < 0 || b.y < 0 || b.x + b.w > f.width || b.y + b.h > f.height)
      out.push(`${label(b)} runs off the ${f.width}×${f.height} canvas.`);
  }
  solid.forEach((a, i) => {
    for (const b of solid.slice(i + 1)) {
      const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (rests(a, b) || rests(b, a)) continue;
      if (x > 2 && y > 2)
        out.push(`${label(a)} and ${label(b)} overlap by ${Math.round(x)}×${Math.round(y)}.`);
    }
  });
  for (const g of f.blocks) {
    if (g.kind !== "group") continue;
    const members = inside(f, g);
    const title = groupTitle(g);
    for (const b of f.blocks) {
      if (b.id === g.id || b.kind === "arrow" || b.kind === "badge") continue;
      const touches = b.x < g.x + g.w && b.x + b.w > g.x && b.y < g.y + g.h && b.y + b.h > g.y;
      const whole = b.x >= g.x && b.y >= g.y && b.x + b.w <= g.x + g.w && b.y + b.h <= g.y + g.h;
      const around = b.kind === "group" && b.w * b.h > g.w * g.h;
      if (touches && !whole && !around)
        out.push(
          `${label(b)} straddles the edge of boundary ${label(g)}: move it fully in or out.`
        );
      else if (members.includes(b) && b.y < title.y + title.h && b.x < title.x + title.w)
        out.push(
          `${label(b)} covers the title of ${label(g)}: start contents at least 40 below its top.`
        );
    }
    if (!members.length) out.push(`Boundary ${label(g)} has nothing in it.`);
  }
  for (const a of f.blocks) {
    if (a.kind !== "arrow") continue;
    const missing = [a.from, a.to].filter(
      (e) => typeof e === "string" && !f.blocks.some((b) => b.id === e)
    );
    if (missing.length) {
      out.push(
        `Arrow "${a.id}" points at ${missing.map((m) => `"${m}"`).join(" and ")}, which isn't there, so it isn't drawn.`
      );
      continue;
    }
    const s = arrowShape(f, a);
    if (!s) {
      out.push(
        `Arrow ${label(a)} isn't drawn: its ends touch or overlap. Leave at least 40 between them.`
      );
      continue;
    }
    const pts = samplePath(s.d);
    for (const b of solid)
      if (b.id !== a.from && b.id !== a.to && pts.some((p) => within(p, b, 4)))
        out.push(
          `Arrow ${label(a)} passes through ${label(b)}: move the block, or set route "elbow" with fromSide/toSide.`
        );
    if (a.label && solid.some((b) => within(s.mid, b)))
      out.push(`The label of arrow ${label(a)} sits on a block.`);
  }
  for (const b of f.blocks)
    if (b.kind === "service" && b.sub) {
      const wide = b.w / b.h > 1.55;
      const room = wide ? b.w - Math.min(34, b.h - 18) - 36 : b.w - 14;
      const need = b.sub.length * 7.2;
      if (need > room)
        out.push(
          `${label(b)}: its second line is cut off. Shorten it, or make w about ${Math.ceil((b.w + need - room) / 10) * 10}.`
        );
      else if (wide && b.h <= 40)
        out.push(`${label(b)}: too short to show its second line, make h 60.`);
    }
  return out;
}

/** What the agent gets back after drawing. */
export const report = ({ figure, notes }: Drawn) => ({
  width: figure.width,
  height: figure.height,
  blocks: figure.blocks.map((b) =>
    b.kind === "arrow"
      ? { id: b.id, kind: b.kind, from: b.from, to: b.to }
      : { id: b.id, kind: b.kind, name: nameOf(figure, b), x: b.x, y: b.y, w: b.w, h: b.h }
  ),
  ignored: notes,
  problems: checkLayout(figure),
});

/** Built from the model's own lists, so it can't fall behind them. */
export const guide = () => ({
  how: [
    `Positions are x, y (top left), w, h in units on a canvas ${WIDTHS.join(", ")} wide (up to 1200 tall). Use 960 for infrastructure diagrams. Leave height out to fit the contents.`,
    "Work left to right in columns. Services are about 180×60 (or 110×80 with the icon on top). Leave 60 to 90 between columns and 40 or more between rows.",
    "Give every block a short id. Arrows join blocks by id and find their own way, so don't give them positions.",
    "Boundaries (kind group) are outlines round other blocks. What is inside is worked out from position: leave 20 round the contents and 45 at the top for the title. They can be nested.",
    "Leave out every `delay` and the figure animates itself in the order the arrows run.",
    "One colour per meaning (say, amber for stores, green for queues). Write a caption. Alt text is generated if you leave it out.",
    "Icons are generic: name vendors in the label or boundary title.",
    "Fix everything in `problems`, then look at a screenshot before inserting.",
  ],
  figure: { width: WIDTHS, background: ["panel", "grid", "none"], caption: "text", alt: "text" },
  everyBlock: {
    color: COLORS,
    in: ENTRANCES,
    delay: "seconds",
    dur: "seconds",
    loop: LOOPS,
  },
  kinds: {
    service: {
      glyph: GLYPH_NAMES,
      label: "name",
      sub: "short second line",
      count: "×n stack",
      status: ["none", "up", "warn", "down"],
    },
    group: {
      glyph: "as service, or none",
      label: "title",
      sub: "beside the title",
      line: ["solid", "dashed", "dotted"],
      tint: "true/false",
    },
    arrow: {
      from: "id",
      to: "id",
      label: "short",
      route: ["straight", "elbow", "curve"],
      fromSide: SIDES,
      toSide: SIDES,
      head: ["end", "both", "none"],
      dashed: "true/false",
      flow: "true for dots travelling along it",
    },
    badge: { text: "step number, 28×28; put it beside its arrow" },
    note: { text: "sticky note" },
    text: {
      text: "words",
      size: "8-120",
      align: ["left", "center", "right"],
      font: ["mono", "display"],
    },
    [SHAPES.join(" | ")]: {
      label: "text",
      sub: "text",
      icon: "emoji",
      fill: ["soft", "solid", "outline"],
    },
    [CHARTS.join(" | ")]: {
      title: "text",
      labels: ["Q1", "Q2"],
      series: [{ name: "Before", values: [1, 2], color: "cyan" }],
      unit: "£, %, ms",
      values: "print the numbers",
      horizontal: "bar only",
      stacked: "bar only",
    },
    stat: { value: "3×", label: "what it is" },
    "terminal | browser": { title: "text", text: "lines; start commands with $" },
    icon: { icon: "emoji" },
  },
  example: TEMPLATES[0]?.figure,
});
