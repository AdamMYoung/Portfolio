/**
 * Figures: charts, diagrams and small animated illustrations in a post, stored
 * as JSON in a ```figure fence and drawn here as SVG. This file is the model
 * and the renderer; there is no runtime. The same string is what the blog
 * ships, what the editor previews and what the figure builder's canvas shows,
 * so they cannot drift apart. Motion is CSS only (figure.css).
 */

export const COLORS = ["cyan", "amber", "pink", "violet", "green", "ink", "dim"] as const;
export type Color = (typeof COLORS)[number];
/** Categorical order, checked for colour-blind separation between neighbours. */
export const SERIES_COLORS: Color[] = ["cyan", "amber", "pink", "violet", "green"];

export const ENTRANCES = [
  "none",
  "fade",
  "rise",
  "drop",
  "left",
  "right",
  "pop",
  "draw",
  "type",
] as const;
export type Entrance = (typeof ENTRANCES)[number];
export const LOOPS = ["none", "pulse", "float", "wobble", "spin", "blink"] as const;
export type Loop = (typeof LOOPS)[number];

export type Series = { name: string; values: number[]; color: Color };

type Base = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: Color;
  /** Entrance, and when it plays (seconds). */
  in: Entrance;
  delay: number;
  dur: number;
  loop: Loop;
};

export const CHARTS = ["bar", "line", "area", "donut", "progress"] as const;
export type ChartKind = (typeof CHARTS)[number];
export type Chart = Base & {
  kind: ChartKind;
  title: string;
  labels: string[];
  series: Series[];
  /** £, $, € go in front of numbers; anything else after them. */
  unit: string;
  /** Print the numbers on the marks. */
  values: boolean;
  /** bar only */
  horizontal: boolean;
  stacked: boolean;
};
export type Stat = Base & { kind: "stat"; value: string; label: string };

export const SHAPES = ["box", "pill", "circle", "diamond", "cylinder", "cloud"] as const;
export type ShapeKind = (typeof SHAPES)[number];
export type Shape = Base & {
  kind: ShapeKind;
  label: string;
  sub: string;
  icon: string;
  fill: "soft" | "solid" | "outline";
};
export type Text = Base & {
  kind: "text";
  text: string;
  size: number;
  align: "left" | "center" | "right";
  font: "mono" | "display";
};
export type Icon = Base & { kind: "icon"; icon: string };
export type Win = Base & { kind: "browser" | "terminal"; title: string; text: string };
export type Picture = Base & { kind: "image"; src: string };

/** An arrow runs between blocks (by id, so it follows them) or loose points. */
export type End = string | { x: number; y: number };
export type Arrow = Base & {
  kind: "arrow";
  from: End;
  to: End;
  route: "straight" | "elbow" | "curve";
  head: "end" | "both" | "none";
  dashed: boolean;
  /** Dots travelling along it. */
  flow: boolean;
  label: string;
};

export type Block = Chart | Stat | Shape | Text | Icon | Win | Picture | Arrow;
export type Kind = Block["kind"];
export type Figure = {
  height: number;
  background: "panel" | "grid" | "none";
  caption: string;
  alt: string;
  blocks: Block[];
};

/** Every figure is drawn on this width; the post scales it to the column. */
export const WIDTH = 640;
export const MIN_HEIGHT = 120;
export const MAX_HEIGHT = 900;

export const isChart = (b: Block): b is Chart => (CHARTS as readonly string[]).includes(b.kind);
export const isShape = (b: Block): b is Shape => (SHAPES as readonly string[]).includes(b.kind);

/* ------------------------------------------------------------------ *
 * Reading: anything in, a complete and safe Figure (or null) out
 * ------------------------------------------------------------------ */
type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {};
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown, d = "", max = 400) =>
  typeof v === "string" ? v.slice(0, max) : typeof v === "number" ? String(v) : d;
const num = (v: unknown, d: number, lo: number, hi: number) => {
  const x = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : Number.NaN;
  return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d;
};
const one = <T extends string>(v: unknown, of: readonly T[], d: T): T =>
  of.includes(v as T) ? (v as T) : d;

const DEFAULT_IN = (kind: Kind): Entrance =>
  kind === "arrow" || (CHARTS as readonly string[]).includes(kind)
    ? "draw"
    : kind === "terminal"
      ? "type"
      : "fade";

const ID = /^[\w-]{1,32}$/;
const end = (v: unknown, d: End): End => {
  if (typeof v === "string" && ID.test(v)) return v;
  const o = obj(v);
  return "x" in o && "y" in o ? { x: num(o.x, 0, -200, 1000), y: num(o.y, 0, -200, 1200) } : d;
};

/** One block from loose data, or null if its kind is unknown. */
export function readBlock(v: unknown, fallbackId: string): Block | null {
  const r = obj(v);
  const kind = r.kind as Kind;
  const base = {
    id: typeof r.id === "string" && ID.test(r.id) ? r.id : fallbackId,
    x: num(r.x, 40, -400, 1000),
    y: num(r.y, 40, -400, 1200),
    w: num(r.w, 160, 10, 1200),
    h: num(r.h, 80, 10, 1200),
    color: one(r.color, COLORS, "cyan"),
    in: one(r.in, ENTRANCES, DEFAULT_IN(kind)),
    delay: num(r.delay, 0, 0, 60),
    dur: num(r.dur, 0.6, 0.1, 30),
    loop: one(r.loop, LOOPS, "none"),
  };
  switch (kind) {
    case "bar":
    case "line":
    case "area":
    case "donut":
    case "progress": {
      const labels = arr(r.labels)
        .slice(0, 60)
        .map((l) => str(l, "", 60));
      const series = arr(r.series)
        .slice(0, 5)
        .map((s, i): Series => {
          const o = obj(s);
          const values = arr(o.values);
          return {
            name: str(o.name, `Series ${i + 1}`, 60),
            color: one(o.color, COLORS, SERIES_COLORS[i] ?? "cyan"),
            values: labels.map((_, k) => num(values[k], 0, -1e15, 1e15)),
          };
        });
      return {
        ...base,
        kind,
        title: str(r.title, "", 120),
        labels,
        series,
        unit: str(r.unit, "", 8),
        values: r.values !== false,
        horizontal: r.horizontal === true,
        stacked: r.stacked === true,
      };
    }
    case "stat":
      return { ...base, kind, value: str(r.value, "0", 24), label: str(r.label, "", 80) };
    case "box":
    case "pill":
    case "circle":
    case "diamond":
    case "cylinder":
    case "cloud":
      return {
        ...base,
        kind,
        label: str(r.label, "", 120),
        sub: str(r.sub, "", 160),
        icon: str(r.icon, "", 16),
        fill: one(r.fill, ["soft", "solid", "outline"] as const, "soft"),
      };
    case "text":
      return {
        ...base,
        kind,
        text: str(r.text, "", 1000),
        size: num(r.size, 18, 8, 120),
        align: one(r.align, ["left", "center", "right"] as const, "left"),
        font: one(r.font, ["mono", "display"] as const, "mono"),
      };
    case "icon":
      return { ...base, kind, icon: str(r.icon, "⭐", 16) };
    case "browser":
    case "terminal":
      return { ...base, kind, title: str(r.title, "", 80), text: str(r.text, "", 2000) };
    case "image": {
      const src = str(r.src);
      // Only files the editor put in public/blog: never another origin.
      const ok = /^\/blog\/[\w./-]+$/.test(src) && !src.includes("..");
      return { ...base, kind, src: ok ? src : "" };
    }
    case "arrow":
      return {
        ...base,
        kind,
        from: end(r.from, { x: 80, y: 80 }),
        to: end(r.to, { x: 240, y: 80 }),
        route: one(r.route, ["straight", "elbow", "curve"] as const, "straight"),
        head: one(r.head, ["end", "both", "none"] as const, "end"),
        dashed: r.dashed === true,
        flow: r.flow === true,
        label: str(r.label, "", 60),
      };
    default:
      return null;
  }
}

export function readFigure(v: unknown): Figure | null {
  const r = obj(v);
  if (!Array.isArray(r.blocks)) return null;
  const seen = new Set<string>();
  const blocks: Block[] = [];
  r.blocks.slice(0, 200).forEach((b, i) => {
    const block = readBlock(b, `b${i + 1}`);
    if (!block) return;
    while (seen.has(block.id)) block.id = `${block.id}-${i + 1}`.slice(-32);
    seen.add(block.id);
    blocks.push(block);
  });
  return {
    height: num(r.height, 320, MIN_HEIGHT, MAX_HEIGHT),
    background: one(r.background, ["panel", "grid", "none"] as const, "panel"),
    caption: str(r.caption, "", 400),
    alt: str(r.alt, "", 1000),
    blocks,
  };
}

export function parseFigure(source: string): Figure | null {
  try {
    return readFigure(JSON.parse(source));
  } catch {
    return null;
  }
}

/** JSON with one block per line: compact, and it diffs well. Fields that are
 *  at their default are left out. */
export function serializeFigure(f: Figure): string {
  const line = (b: Block) => {
    const defaults = readBlock({ kind: b.kind }, b.id) as unknown as Raw;
    const out: Raw = { kind: b.kind, id: b.id };
    // An arrow's box is worked out from its ends.
    const skip = b.kind === "arrow" ? ["x", "y", "w", "h"] : [];
    for (const [k, v] of Object.entries(b)) {
      if (k in out || skip.includes(k)) continue;
      const geometry = k === "x" || k === "y" || k === "w" || k === "h";
      if (geometry || JSON.stringify(v) !== JSON.stringify(defaults[k])) out[k] = v;
    }
    return `    ${JSON.stringify(out)}`;
  };
  const head = (["height", "background", "caption", "alt"] as const)
    .filter((k) => k === "height" || f[k])
    .map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(f[k])},`);
  return ["{", ...head, '  "blocks": [', f.blocks.map(line).join(",\n"), "  ]", "}"]
    .filter(Boolean)
    .join("\n");
}

/* ------------------------------------------------------------------ *
 * Drawing helpers
 * ------------------------------------------------------------------ */
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const r2 = (x: number) => Math.round(x * 100) / 100;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Both fonts are monospaced, so text can be measured without a browser. */
const CHAR = { mono: 0.6, display: 0.4 };
const widthOf = (s: string, size: number, font: keyof typeof CHAR = "mono") =>
  [...s].length * size * CHAR[font];
const clip = (s: string, w: number, size: number, font: keyof typeof CHAR = "mono") => {
  const max = Math.floor(w / (size * CHAR[font]));
  const c = [...s];
  return c.length <= max ? s : max < 2 ? "" : `${c.slice(0, max - 1).join("")}…`;
};
function wrapText(s: string, w: number, size: number, font: keyof typeof CHAR = "mono") {
  const max = Math.max(1, Math.floor(w / (size * CHAR[font]) + 0.01));
  return s.split("\n").flatMap((para) => {
    const out: string[] = [];
    let line = "";
    for (const word of para.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if ([...next].length <= max || !line) line = next;
      else {
        out.push(line);
        line = word;
      }
    }
    out.push(line);
    return out;
  });
}

type TextOpts = {
  size?: number;
  anchor?: "start" | "middle" | "end";
  cls?: string;
};
const text = (x: number, y: number, s: string, o: TextOpts = {}) =>
  s
    ? `<text x="${r2(x)}" y="${r2(y)}" font-size="${o.size ?? 13}" text-anchor="${o.anchor ?? "start"}" class="fig-t${o.cls ? ` ${o.cls}` : ""}" xml:space="preserve">${esc(s)}</text>`
    : "";

/** Something that turns up with (or just after) the mark it belongs to. */
const late = (b: Block, delay: number, s: string) =>
  b.in === "draw" && s
    ? `<g class="fig-a fig-fade" style="--d:${r2(b.delay + delay)}s;--t:0.3s">${s}</g>`
    : s;

const paint = (c: Color) => `--c:var(--fig-${c})`;
/** Timing of one part of a block that animates piece by piece. */
const step = (b: Block, i: number, n: number) =>
  `--d:${r2(b.delay + (n > 1 ? (b.dur * 0.6 * i) / (n - 1) : 0))}s;--t:${r2(n > 1 ? b.dur * 0.4 : b.dur)}s`;
export function formatNumber(v: number, unit = ""): string {
  const a = Math.abs(v);
  const n =
    a >= 10_000
      ? new Intl.NumberFormat("en-GB", { notation: "compact", maximumFractionDigits: 1 }).format(v)
      : new Intl.NumberFormat("en-GB", { maximumFractionDigits: a < 10 ? 2 : 1 }).format(v);
  return /^[£$€¥]$/.test(unit) ? n.replace(/^-?/, (m) => m + unit) : n + unit;
}

/** Round axis steps covering lo..hi. */
export function ticks(lo: number, hi: number, count = 4): number[] {
  if (lo === hi) hi = lo + (Math.abs(lo) || 1);
  const rough = (hi - lo) / count;
  const mag = 10 ** Math.floor(Math.log10(rough));
  const unit = [1, 2, 2.5, 5, 10].find((m) => rough <= m * mag) ?? 10;
  const s = unit * mag;
  const from = Math.floor(lo / s + 1e-9);
  const to = Math.ceil(hi / s - 1e-9);
  return range(to - from + 1).map((i) => Number(((from + i) * s).toPrecision(12)));
}

/* ------------------------------------------------------------------ *
 * Charts (drawn at 0,0 in a w × h box)
 * ------------------------------------------------------------------ */
const roundedBar = (x: number, y: number, w: number, h: number, side: "t" | "b" | "l" | "r") => {
  const r = Math.min(4, w / 2, h / 2);
  const c = { tl: r, tr: r, br: r, bl: r };
  if (side === "t") c.bl = c.br = 0;
  if (side === "b") c.tl = c.tr = 0;
  if (side === "r") c.tl = c.bl = 0;
  if (side === "l") c.tr = c.br = 0;
  const a = (rr: number, dx: number, dy: number) =>
    rr ? `a${r2(rr)} ${r2(rr)} 0 0 1 ${r2(dx)} ${r2(dy)}` : "";
  return `M${r2(x + c.tl)} ${r2(y)}H${r2(x + w - c.tr)}${a(c.tr, c.tr, c.tr)}V${r2(y + h - c.br)}${a(c.br, -c.br, c.br)}H${r2(x + c.bl)}${a(c.bl, -c.bl, -c.bl)}V${r2(y + c.tl)}${a(c.tl, c.tl, -c.tl)}Z`;
};

/** Title and legend; returns the markup and the height they took. */
function chartHead(b: Chart, keys: { name: string; color: Color }[]) {
  let y = 0;
  let out = "";
  if (b.title) {
    out += text(0, 17, clip(b.title, b.w, 22, "display"), { size: 22, cls: "fig-t--title" });
    y += 28;
  }
  if (keys.length > 1) {
    let x = 0;
    for (const k of keys) {
      const w = widthOf(k.name, 12) + 30;
      if (x && x + w > b.w) {
        x = 0;
        y += 18;
      }
      out += `<rect x="${r2(x)}" y="${y + 2}" width="10" height="10" rx="2" class="fig-fill" style="${paint(k.color)}"/>${text(x + 15, y + 11, k.name, { size: 12, cls: "fig-t--dim" })}`;
      x += w;
    }
    y += 22;
  }
  return { out, y: y ? y + 6 : 4 };
}

function drawBars(b: Chart): string {
  const n = b.labels.length;
  const m = b.series.length;
  if (!n || !m) return "";
  const head = chartHead(b, b.series);
  const flip = b.horizontal;
  const sums = (sign: 1 | -1) =>
    range(n).map((i) =>
      b.series.reduce((s, x) => s + Math.max(0, sign * (x.values[i] ?? 0)) * sign, 0)
    );
  const all = b.stacked ? [...sums(1), ...sums(-1)] : b.series.flatMap((s) => s.values);
  const tk = ticks(Math.min(0, ...all), Math.max(0, ...all));
  const lo = tk[0] ?? 0;
  const hi = tk.at(-1) ?? 1;

  const tickText = tk.map((t) => formatNumber(t, b.unit));
  const left = flip
    ? Math.min(b.w * 0.35, Math.max(...b.labels.map((l) => widthOf(l, 12))) + 10)
    : Math.max(...tickText.map((t) => widthOf(t, 12))) + 8;
  // Room for the number past the end of the longest bar.
  const right = flip
    ? b.values
      ? Math.max(...all.map((v) => widthOf(formatNumber(v, b.unit), 12))) + 8
      : 12
    : 0;
  const px0 = left;
  const px1 = b.w - right;
  const py0 = head.y + (b.values && !flip ? 14 : 4);
  const py1 = b.h - 20;
  const at = (v: number) => {
    const f = (v - lo) / (hi - lo);
    return flip ? px0 + f * (px1 - px0) : py1 - f * (py1 - py0);
  };
  let out = head.out;
  tk.forEach((t, i) => {
    const p = r2(at(t));
    const cls = t === 0 ? "fig-axis" : "fig-gridline";
    out += flip
      ? `<path d="M${p} ${py0}V${r2(py1)}" class="${cls}"/>${text(p, py1 + 15, tickText[i] ?? "", { size: 12, anchor: "middle", cls: "fig-t--dim" })}`
      : `<path d="M${r2(px0)} ${p}H${r2(px1)}" class="${cls}"/>${text(px0 - 8, p + 4, tickText[i] ?? "", { size: 12, anchor: "end", cls: "fig-t--dim" })}`;
  });

  const band = (flip ? py1 - py0 : px1 - px0) / n;
  const lanes = b.stacked ? 1 : m;
  const thick = Math.max(
    2,
    Math.min(lanes === 1 ? 44 : 28, (band * 0.72 - (lanes - 1) * 2) / lanes)
  );
  const group = thick * lanes + (lanes - 1) * 2;
  const every = flip
    ? 1
    : Math.max(
        1,
        Math.ceil((Math.max(...b.labels.map((l) => Math.min(widthOf(l, 12), 90))) + 6) / band)
      );
  const total = n * m;
  range(n).forEach((i) => {
    const start = (flip ? py0 : px0) + band * i + (band - group) / 2;
    let up = 0;
    let down = 0;
    b.series.forEach((s, k) => {
      const v = s.values[i] ?? 0;
      const from = b.stacked ? (v >= 0 ? up : down) : 0;
      if (b.stacked) {
        if (v >= 0) up += v;
        else down += v;
      }
      const p = start + (b.stacked ? 0 : k * (thick + 2));
      const a = at(from);
      const z = at(from + v);
      // Stacked segments keep a sliver of background between them.
      const gap = b.stacked && from !== 0 ? 2 : 0;
      const len = Math.max(0, Math.abs(z - a) - gap);
      const neg = v < 0;
      const d = flip
        ? roundedBar(neg ? z : a + gap, p, len, thick, neg ? "l" : "r")
        : roundedBar(p, neg ? a + gap : z, thick, len, neg ? "b" : "t");
      const grow = flip ? (neg ? "fig-grow-l" : "fig-grow-r") : neg ? "fig-grow-d" : "fig-grow-u";
      const order = i * m + k;
      out += `<path d="${d}" class="fig-fill${b.in === "draw" ? ` fig-a ${grow}` : ""}" style="${paint(s.color)};${step(b, order, total)}"><title>${esc(`${b.labels[i]}${m > 1 ? `, ${s.name}` : ""}: ${formatNumber(v, b.unit)}`)}</title></path>`;
      const lbl = formatNumber(v, b.unit);
      const when = b.dur * 0.3 + (b.dur * 0.6 * order) / total;
      if (b.values && !b.stacked && (flip || widthOf(lbl, 12) <= (m === 1 ? band : thick + 2))) {
        out += late(
          b,
          when,
          flip
            ? text(z + (neg ? -5 : 5), p + thick / 2 + 4, lbl, {
                size: 12,
                anchor: neg ? "end" : "start",
              })
            : text(p + thick / 2, z + (neg ? 14 : -5), lbl, { size: 12, anchor: "middle" })
        );
      }
    });
    if (b.stacked && b.values) {
      const lbl = formatNumber(up + down, b.unit);
      out += late(
        b,
        b.dur * 0.4 + (b.dur * 0.6 * i) / n,
        flip
          ? text(at(up) + 5, start + thick / 2 + 4, lbl, { size: 12 })
          : text(start + thick / 2, at(up) - 5, lbl, { size: 12, anchor: "middle" })
      );
    }
    const name = b.labels[i] ?? "";
    if (flip)
      out += text(px0 - 8, start + group / 2 + 4, clip(name, px0 - 8, 12), {
        size: 12,
        anchor: "end",
      });
    else if (i % every === 0)
      out += text(px0 + band * (i + 0.5), py1 + 16, clip(name, band * every, 12), {
        size: 12,
        anchor: "middle",
      });
  });
  return out;
}

function drawLines(b: Chart): string {
  const n = b.labels.length;
  const m = b.series.length;
  if (!n || !m) return "";
  const area = b.kind === "area";
  const all = b.series.flatMap((s) => s.values);
  const min = Math.min(...all);
  const max = Math.max(...all);
  const tk = ticks(
    area || (min >= 0 && min < max * 0.5) ? Math.min(0, min) : min,
    area ? Math.max(0, max) : max
  );
  const lo = tk[0] ?? 0;
  const hi = tk.at(-1) ?? 1;
  const tickText = tk.map((t) => formatNumber(t, b.unit));

  const ends = b.series.map((s) => formatNumber(s.values.at(-1) ?? 0, b.unit));
  const px0 = Math.max(...tickText.map((t) => widthOf(t, 12))) + 8;
  const px1 = b.w - (b.values ? Math.max(...ends.map((e) => widthOf(e, 12))) + 12 : 8);
  const head = chartHead(b, b.series);
  const py0 = head.y + 4;
  const py1 = b.h - 22;
  const atX = (i: number) =>
    n === 1 ? (px0 + px1) / 2 : px0 + 6 + ((px1 - px0 - 12) * i) / (n - 1);
  const atY = (v: number) => py1 - ((v - lo) / (hi - lo)) * (py1 - py0);

  let out = head.out;
  tk.forEach((t, i) => {
    const y = r2(atY(t));
    out += `<path d="M${r2(px0)} ${y}H${r2(px1)}" class="${i === 0 ? "fig-axis" : "fig-gridline"}"/>${text(px0 - 8, y + 4, tickText[i] ?? "", { size: 12, anchor: "end", cls: "fig-t--dim" })}`;
  });
  const slot = n > 1 ? atX(1) - atX(0) : px1 - px0;
  const every = Math.max(
    1,
    Math.ceil((Math.max(...b.labels.map((l) => Math.min(widthOf(l, 12), 90))) + 8) / slot)
  );
  b.labels.forEach((l, i) => {
    if (i % every) return;
    const w = widthOf(l, 12) / 2;
    out += text(Math.min(b.w - w, Math.max(w, atX(i))), py1 + 17, clip(l, slot * every, 12), {
      size: 12,
      anchor: "middle",
    });
  });

  // End labels that would sit on top of each other: keep the first, drop the rest.
  const taken: number[] = [];
  b.series.forEach((s, k) => {
    const pts = s.values.map((v, i) => `${r2(atX(i))} ${r2(atY(v))}`);
    const line = `M${pts.join("L")}`;
    const css = paint(s.color);
    if (area) {
      const base = r2(atY(Math.max(lo, Math.min(hi, 0))));
      out += `<path d="${line}L${r2(atX(n - 1))} ${base}L${r2(atX(0))} ${base}Z" fill-opacity="${m > 1 ? 0.14 : 0.22}" class="fig-fill${b.in === "draw" ? " fig-a fig-fade" : ""}" style="${css};--d:${r2(b.delay + b.dur * 0.5)}s;--t:${r2(b.dur * 0.5)}s"/>`;
    }
    out += `<path d="${line}" pathLength="1" class="fig-line${b.in === "draw" ? " fig-a fig-draw" : ""}" style="${css};--d:${r2(b.delay + (b.dur * 0.2 * k) / m)}s;--t:${r2(b.dur * 0.8)}s"/>`;
    s.values.forEach((v, i) => {
      const dot = n <= 24;
      out += `<circle cx="${r2(atX(i))}" cy="${r2(atY(v))}" r="${dot ? 4 : 6}" class="${dot ? "fig-dot" : "fig-hit"}${b.in === "draw" && dot ? " fig-a fig-pop" : ""}" style="${css};--d:${r2(b.delay + (b.dur * 0.8 * i) / n)}s;--t:0.3s"><title>${esc(`${b.labels[i]}${m > 1 ? `, ${s.name}` : ""}: ${formatNumber(v, b.unit)}`)}</title></circle>`;
    });
    const y = atY(s.values.at(-1) ?? 0);
    if (b.values && !taken.some((t) => Math.abs(t - y) < 13)) {
      taken.push(y);
      out += late(b, b.dur * 0.8, text(atX(n - 1) + 9, y + 4, ends[k] ?? "", { size: 12 }));
    }
  });
  return out;
}

const sliceColor = (b: Chart, i: number): Color =>
  i === 0
    ? (b.series[0]?.color ?? "cyan")
    : (SERIES_COLORS.filter((c) => c !== b.series[0]?.color)[i - 1] ?? "dim");

function drawDonut(b: Chart): string {
  const vals = (b.series[0]?.values ?? []).map((v) => Math.max(0, v));
  const total = vals.reduce((a, v) => a + v, 0);
  if (!total) return "";
  let out = "";
  let top = 0;
  if (b.title) {
    out += text(0, 17, clip(b.title, b.w, 22, "display"), { size: 22, cls: "fig-t--title" });
    top = 32;
  }
  const h = b.h - top;
  const wide = b.w > h * 1.45;
  const rows = vals.length;
  const D = wide ? h : Math.min(b.w, h - rows * 20 - 8);
  if (D < 30) return out;
  const cx = wide ? D / 2 : b.w / 2;
  const cy = top + D / 2;
  const stroke = Math.max(8, D * 0.17);
  const R = D / 2 - stroke / 2 - 1;
  const gap = rows > 1 ? 2.5 / (2 * Math.PI * R) : 0;
  let from = 0;
  vals.forEach((v, i) => {
    const f = v / total;
    const len = Math.max(0, f - gap);
    if (f > 0)
      out += `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(R)}" pathLength="1" stroke-width="${r2(stroke)}" stroke-dasharray="${len.toFixed(4)} 1" stroke-dashoffset="${(-from).toFixed(4)}" transform="rotate(-90 ${r2(cx)} ${r2(cy)})" class="fig-arc${b.in === "draw" ? " fig-a fig-sweep" : ""}" style="${paint(sliceColor(b, i))};--d:${r2(b.delay + b.dur * 0.7 * from)}s;--t:${r2(Math.max(0.15, b.dur * 0.3 + b.dur * 0.7 * f))}s"><title>${esc(`${b.labels[i]}: ${formatNumber(v, b.unit)} (${Math.round(f * 100)}%)`)}</title></circle>`;
    from += f;
  });
  const mid = formatNumber(total, b.unit);
  const size = Math.min(D * 0.26, (R * 1.5) / (mid.length * CHAR.display));
  if (b.unit !== "%")
    out += text(cx, cy + size * 0.3, mid, {
      size: r2(size),
      anchor: "middle",
      cls: "fig-t--title",
    });
  const lx = wide ? D + 24 : 0;
  const ly = wide ? top + (h - rows * 22) / 2 : top + D + 10;
  const rowH = wide ? 22 : 20;
  vals.forEach((v, i) => {
    const y = ly + i * rowH;
    const val = b.values ? `${Math.round((v / total) * 100)}%` : "";
    out += `<rect x="${r2(lx)}" y="${r2(y + 3)}" width="10" height="10" rx="2" class="fig-fill" style="${paint(sliceColor(b, i))}"/>${text(lx + 16, y + 12, clip(b.labels[i] ?? "", b.w - lx - 20 - widthOf(val, 13), 13))}${text(b.w, y + 12, val, { anchor: "end", cls: "fig-t--dim" })}`;
  });
  return out;
}

function drawProgress(b: Chart): string {
  const s = b.series[0];
  if (!s || !b.labels.length) return "";
  const head = chartHead(b, []);
  const n = b.labels.length;
  const max = b.unit === "%" ? 100 : Math.max(...s.values, 1);
  const row = (b.h - head.y) / n;
  const bar = Math.min(14, Math.max(4, row - 24));
  return (
    head.out +
    b.labels
      .map((l, i) => {
        const v = s.values[i] ?? 0;
        const y = head.y + row * i;
        const w = Math.min(1, Math.max(0, v / max)) * b.w;
        const val = b.values ? formatNumber(v, b.unit) : "";
        return `${text(0, y + 12, clip(l, b.w - widthOf(val, 13) - 10, 13))}${text(b.w, y + 12, val, { anchor: "end" })}<rect x="0" y="${r2(y + 19)}" width="${r2(b.w)}" height="${r2(bar)}" rx="${r2(bar / 2)}" class="fig-track" style="${paint(s.color)}"/><rect x="0" y="${r2(y + 19)}" width="${r2(w)}" height="${r2(bar)}" rx="${r2(Math.min(bar, w) / 2)}" class="fig-fill${b.in === "draw" ? " fig-a fig-grow-r" : ""}" style="${paint(s.color)};${step(b, i, n)}"><title>${esc(`${l}: ${formatNumber(v, b.unit)}`)}</title></rect>`;
      })
      .join("")
  );
}

/* ------------------------------------------------------------------ *
 * Shapes, text, windows
 * ------------------------------------------------------------------ */
function outline(b: Shape): string {
  const { w, h } = b;
  const cls = `class="fig-shape fig-shape--${b.fill}"`;
  switch (b.kind) {
    case "circle":
      return `<ellipse cx="${r2(w / 2)}" cy="${r2(h / 2)}" rx="${r2(w / 2)}" ry="${r2(h / 2)}" ${cls}/>`;
    case "diamond":
      return `<path d="M${r2(w / 2)} 0L${w} ${r2(h / 2)}L${r2(w / 2)} ${h}L0 ${r2(h / 2)}Z" ${cls}/>`;
    case "cylinder": {
      const e = Math.min(14, h / 5);
      const a = `a${r2(w / 2)} ${r2(e)} 0 0 0`;
      return `<path d="M0 ${r2(e)}V${r2(h - e)}${a} ${w} 0V${r2(e)}${`a${r2(w / 2)} ${r2(e)} 0 0 0`} ${-w} 0${a} ${w} 0" ${cls}/>`;
    }
    case "cloud":
      return `<path d="M${r2(w * 0.24)} ${r2(h * 0.94)}C${r2(-w * 0.06)} ${r2(h * 0.96)} ${r2(-w * 0.04)} ${r2(h * 0.46)} ${r2(w * 0.18)} ${r2(h * 0.46)}C${r2(w * 0.18)} ${r2(h * 0.02)} ${r2(w * 0.56)} ${r2(-h * 0.1)} ${r2(w * 0.64)} ${r2(h * 0.28)}C${r2(w * 0.86)} ${r2(h * 0.14)} ${r2(w * 0.98)} ${r2(h * 0.4)} ${r2(w * 0.9)} ${r2(h * 0.52)}C${r2(w * 1.06)} ${r2(h * 0.62)} ${r2(w * 1.0)} ${r2(h * 0.96)} ${r2(w * 0.8)} ${r2(h * 0.94)}Z" ${cls}/>`;
    default:
      return `<rect width="${w}" height="${h}" rx="${b.kind === "pill" ? r2(h / 2) : 6}" ${cls}/>`;
  }
}

function drawShape(b: Shape): string {
  const inner =
    b.w *
      (b.kind === "diamond" ? 0.6 : b.kind === "circle" ? 0.78 : b.kind === "cloud" ? 0.72 : 1) -
    16;
  const solid = b.fill === "solid" ? ` fig-t--on-${b.color}` : "";
  // Shrink before wrapping mid-diagram: a label is at most three lines.
  let size = 16;
  let lines = b.label ? wrapText(b.label, inner, size) : [];
  while (size > 10 && (lines.length > 3 || lines.some((l) => widthOf(l, size) > inner))) {
    size--;
    lines = wrapText(b.label, inner, size);
  }
  const sub = b.sub ? wrapText(b.sub, inner, 12).slice(0, 3) : [];
  const icon = b.icon ? 26 : 0;
  const total =
    icon +
    (icon && lines.length ? 6 : 0) +
    lines.length * size * 1.2 +
    (sub.length ? 3 + sub.length * 15 : 0);
  let y =
    (b.h - total) / 2 +
    (b.kind === "cylinder" ? Math.min(14, b.h / 5) * 0.7 : b.kind === "cloud" ? b.h * 0.08 : 0);
  let out = outline(b);
  if (icon) {
    out += text(b.w / 2, y + 21, b.icon, { size: 22, anchor: "middle", cls: "fig-t--emoji" });
    y += icon + 6;
  }
  for (const l of lines) {
    out += text(b.w / 2, y + size * 0.92, l, {
      size,
      anchor: "middle",
      cls: `fig-t--bold${solid}`,
    });
    y += size * 1.2;
  }
  y += 3;
  for (const l of sub) {
    out += text(b.w / 2, y + 11, l, { size: 12, anchor: "middle", cls: solid || "fig-t--dim" });
    y += 15;
  }
  return out;
}

function drawText(b: Text): string {
  const lines = wrapText(b.text, b.w, b.size, b.font);
  const x = b.align === "center" ? b.w / 2 : b.align === "right" ? b.w : 0;
  const anchor = b.align === "center" ? "middle" : b.align === "right" ? "end" : "start";
  const cls = `fig-t--c${b.font === "display" ? " fig-t--display" : ""}`;
  return lines
    .map((l, i) => {
      const t = text(x, b.size * (0.95 + i * 1.3), l, { size: b.size, anchor, cls });
      return b.in === "type" && t ? `<g${typed(b, l, i, lines.length)}>${t}</g>` : t;
    })
    .join("");
}
/** A line being typed: uncovered one character at a time, after the ones above it. */
const typed = (b: Block, line: string, i: number, n: number) =>
  ` class="fig-a fig-type" style="--d:${r2(b.delay + (b.dur * i) / n)}s;--t:${r2(b.dur / n)}s;--n:${Math.max(1, [...line].length)}"`;

function drawWindow(b: Win): string {
  const bar = 24;
  const term = b.kind === "terminal";
  const size = 13;
  const lines = wrapText(b.text, b.w - 24, size).slice(
    0,
    Math.max(1, Math.floor((b.h - bar - 14) / 19))
  );
  const chrome = `<rect width="${b.w}" height="${b.h}" rx="6" class="fig-win${term ? " fig-win--term" : ""}"/><path d="M0 ${bar}V6a6 6 0 0 1 6-6H${r2(b.w - 6)}a6 6 0 0 1 6 6V${bar}Z" class="fig-win__bar"/>${["pink", "amber", "green"].map((c, i) => `<circle cx="${14 + i * 14}" cy="12" r="4" class="fig-fill" style="--c:var(--fig-${c})"/>`).join("")}`;
  const title = term
    ? text(b.w / 2, 16, clip(b.title, b.w - 120, 12), {
        size: 12,
        anchor: "middle",
        cls: "fig-t--dim",
      })
    : `<rect x="58" y="5" width="${r2(Math.max(10, b.w - 70))}" height="14" rx="7" class="fig-win__url"/>${text(67, 16, clip(b.title, b.w - 88, 11), { size: 11, cls: "fig-t--dim" })}`;
  const body = lines
    .map((l, i) => {
      const y = bar + 20 + i * 19;
      const prompt = term && /^[$>#] /.test(l);
      const t = prompt
        ? `<text x="12" y="${y}" font-size="${size}" class="fig-t" xml:space="preserve"><tspan class="fig-t--c">${esc(l.slice(0, 1))}</tspan>${esc(l.slice(1))}</text>`
        : text(12, y, l, { size, cls: term ? "fig-t--dim" : "" });
      return b.in === "type" && t ? `<g${typed(b, l, i, lines.length)}>${t}</g>` : t;
    })
    .join("");
  return chrome + title + body;
}

function drawStat(b: Stat): string {
  const label = b.label ? wrapText(b.label, b.w, 13).slice(0, 2) : [];
  const room = b.h - label.length * 17 - (label.length ? 4 : 0);
  const size = Math.max(
    16,
    Math.min(room * 1.15, b.w / (Math.max(1, b.value.length) * CHAR.display))
  );
  return `${text(b.w / 2, room / 2 + size * 0.32, b.value, { size: r2(size), anchor: "middle", cls: "fig-t--stat" })}${label.map((l, i) => text(b.w / 2, room + 14 + i * 17, l, { anchor: "middle", cls: "fig-t--dim" })).join("")}`;
}

/* ------------------------------------------------------------------ *
 * Arrows
 * ------------------------------------------------------------------ */
type P = { x: number; y: number };
type Side = "l" | "r" | "t" | "b";
const NORMAL: Record<Side, P> = {
  l: { x: -1, y: 0 },
  r: { x: 1, y: 0 },
  t: { x: 0, y: -1 },
  b: { x: 0, y: 1 },
};

type Anchor = { c: P; w: number; h: number; round: boolean; diamond: boolean };
function anchorOf(f: Figure, e: End): Anchor {
  const b = typeof e === "string" ? f.blocks.find((x) => x.id === e && x.kind !== "arrow") : null;
  if (b)
    return {
      c: { x: b.x + b.w / 2, y: b.y + b.h / 2 },
      w: b.w,
      h: b.h,
      round: b.kind === "circle",
      diamond: b.kind === "diamond",
    };
  return {
    c: typeof e === "string" ? { x: 0, y: 0 } : e,
    w: 0,
    h: 0,
    round: false,
    diamond: false,
  };
}
/** Where a line from the anchor's centre towards `to` leaves its outline. */
function exit(a: Anchor, to: P): P {
  const dx = to.x - a.c.x;
  const dy = to.y - a.c.y;
  if (!a.w || (!dx && !dy)) return a.c;
  const u = Math.abs(dx) / (a.w / 2);
  const v = Math.abs(dy) / (a.h / 2);
  const k = 1 / (a.round ? Math.hypot(u, v) : a.diamond ? u + v : Math.max(u, v));
  return { x: a.c.x + dx * k, y: a.c.y + dy * k };
}
const sideOf = (a: Anchor, s: Side): P => ({
  x: a.c.x + (NORMAL[s].x * a.w) / 2,
  y: a.c.y + (NORMAL[s].y * a.h) / 2,
});

export type ArrowShape = { d: string; start: P; end: P; mid: P; startDir: P; endDir: P };

/** The geometry of an arrow, or null when its ends sit on top of each other
 *  or on a block that no longer exists. */
export function arrowShape(f: Figure, a: Arrow): ArrowShape | null {
  const exists = (e: End) => typeof e !== "string" || f.blocks.some((b) => b.id === e);
  if (!exists(a.from) || !exists(a.to)) return null;
  const A = anchorOf(f, a.from);
  const B = anchorOf(f, a.to);
  const pad = 5;
  const push = (p: P, dir: P, on: boolean): P =>
    on ? { x: p.x + dir.x * pad, y: p.y + dir.y * pad } : p;
  const pt = (p: P) => `${r2(p.x)} ${r2(p.y)}`;

  if (a.route === "straight") {
    let s = exit(A, B.c);
    let e = exit(B, A.c);
    const len = Math.hypot(e.x - s.x, e.y - s.y);
    // Too close, or the blocks overlap and it would point backwards.
    if (len < 14 || (e.x - s.x) * (B.c.x - A.c.x) + (e.y - s.y) * (B.c.y - A.c.y) < 0) return null;
    const u = { x: (e.x - s.x) / len, y: (e.y - s.y) / len };
    s = push(s, u, A.w > 0);
    e = push(e, { x: -u.x, y: -u.y }, B.w > 0);
    return {
      d: `M${pt(s)}L${pt(e)}`,
      start: s,
      end: e,
      mid: { x: (s.x + e.x) / 2, y: (s.y + e.y) / 2 },
      startDir: { x: -u.x, y: -u.y },
      endDir: u,
    };
  }

  // Leave by the side that faces the other end with the most room between them.
  const dx = B.c.x - A.c.x;
  const dy = B.c.y - A.c.y;
  const roomX = Math.abs(dx) - (A.w + B.w) / 2;
  const roomY = Math.abs(dy) - (A.h + B.h) / 2;
  const across = roomX >= roomY;
  if (Math.max(roomX, roomY) < 8) return null;
  const sa: Side = across ? (dx > 0 ? "r" : "l") : dy > 0 ? "b" : "t";
  const sb: Side = across ? (dx > 0 ? "l" : "r") : dy > 0 ? "t" : "b";
  const s = push(sideOf(A, sa), NORMAL[sa], A.w > 0);
  const e = push(sideOf(B, sb), NORMAL[sb], B.w > 0);
  const mid = { x: (s.x + e.x) / 2, y: (s.y + e.y) / 2 };
  const endDir = { x: -NORMAL[sb].x, y: -NORMAL[sb].y };
  const startDir = { x: -NORMAL[sa].x, y: -NORMAL[sa].y };
  const bend = across ? Math.abs(e.x - s.x) / 2 : Math.abs(e.y - s.y) / 2;
  const d =
    a.route === "curve"
      ? `M${pt(s)}C${r2(s.x + NORMAL[sa].x * bend)} ${r2(s.y + NORMAL[sa].y * bend)} ${r2(e.x + NORMAL[sb].x * bend)} ${r2(e.y + NORMAL[sb].y * bend)} ${pt(e)}`
      : across
        ? `M${pt(s)}H${r2(mid.x)}V${r2(e.y)}H${r2(e.x)}`
        : `M${pt(s)}V${r2(mid.y)}H${r2(e.x)}V${r2(e.y)}`;
  return { d, start: s, end: e, mid, startDir, endDir };
}

const headAt = (p: P, dir: P) => {
  const L = 10;
  const W = 5;
  const bx = p.x - dir.x * L;
  const by = p.y - dir.y * L;
  return `M${r2(p.x)} ${r2(p.y)}L${r2(bx - dir.y * W)} ${r2(by + dir.x * W)}L${r2(bx + dir.y * W)} ${r2(by - dir.x * W)}Z`;
};

function drawArrow(f: Figure, a: Arrow): string {
  const g = arrowShape(f, a);
  if (!g) return "";
  // A dashed line can't also be drawn on with dashes, so it fades in instead.
  const anim = a.in === "draw" ? (a.dashed ? " fig-a fig-fade" : " fig-a fig-draw") : "";
  const lateCss = `--d:${r2(a.delay + a.dur * 0.75)}s;--t:${r2(Math.max(0.15, a.dur * 0.25))}s`;
  const fade = a.in === "draw" ? " fig-a fig-fade" : "";
  let out = `<path d="${g.d}" ${a.dashed ? 'stroke-dasharray="6 5"' : 'pathLength="1"'} class="fig-line${a.dashed ? "" : " fig-line--solid"}${anim}" style="--d:${a.delay}s;--t:${a.dur}s"/>`;
  if (a.head !== "none")
    out += `<path d="${headAt(g.end, g.endDir)}" class="fig-fill${fade}" style="${lateCss}"/>`;
  if (a.head === "both")
    out += `<path d="${headAt(g.start, g.startDir)}" class="fig-fill${fade}" style="${lateCss}"/>`;
  if (a.flow)
    out += range(3)
      .map(
        (i) =>
          `<circle r="4" class="fig-packet" style="offset-path:path('${g.d}');--d:${r2(a.delay + a.dur + i * 0.7)}s"/>`
      )
      .join("");
  if (a.label) {
    const w = widthOf(a.label, 12) + 12;
    out += `<g class="${fade.trim()}" style="${lateCss}"><rect x="${r2(g.mid.x - w / 2)}" y="${r2(g.mid.y - 10)}" width="${r2(w)}" height="20" rx="4" class="fig-tag"/>${text(g.mid.x, g.mid.y + 4, a.label, { size: 12, anchor: "middle" })}</g>`;
  }
  return out;
}

/* ------------------------------------------------------------------ *
 * Putting it together
 * ------------------------------------------------------------------ */
function drawBlock(f: Figure, b: Block): string {
  switch (b.kind) {
    case "bar":
      return drawBars(b);
    case "line":
    case "area":
      return drawLines(b);
    case "donut":
      return drawDonut(b);
    case "progress":
      return drawProgress(b);
    case "stat":
      return drawStat(b);
    case "text":
      return drawText(b);
    case "icon":
      return text(b.w / 2, b.h / 2 + Math.min(b.w, b.h) * 0.3, b.icon, {
        size: r2(Math.min(b.w, b.h) * 0.84),
        anchor: "middle",
        cls: "fig-t--emoji",
      });
    case "browser":
    case "terminal":
      return drawWindow(b);
    case "image":
      return b.src
        ? `<image href="${esc(b.src)}" width="${b.w}" height="${b.h}" preserveAspectRatio="xMidYMid meet"/>`
        : `<rect width="${b.w}" height="${b.h}" rx="6" class="fig-shape fig-shape--outline"/>`;
    case "arrow":
      return drawArrow(f, b);
    default:
      return drawShape(b);
  }
}

/** Everything inside the <svg>. */
export function renderBlocks(f: Figure): string {
  return f.blocks
    .map((b) => {
      const whole = b.in !== "none" && b.in !== "draw" && b.in !== "type";
      const body = drawBlock(f, b);
      const placed =
        b.kind === "arrow" ? body : `<g transform="translate(${r2(b.x)} ${r2(b.y)})">${body}</g>`;
      const looped =
        b.loop === "none" ? placed : `<g class="fig-loop fig-loop--${b.loop}">${placed}</g>`;
      return `<g${whole ? ` class="fig-a fig-${b.in}"` : ""} style="${paint(b.color)};--d:${b.delay}s;--t:${b.dur}s">${looped}</g>`;
    })
    .join("");
}

export function renderSvg(f: Figure): string {
  const grid =
    f.background === "grid"
      ? `<path d="${range(Math.floor(WIDTH / 32) + 1)
          .map((i) => `M${i * 32} 0V${f.height}`)
          .join("")}${range(Math.floor(f.height / 32) + 1)
          .map((i) => `M0 ${i * 32}H${WIDTH}`)
          .join("")}" class="fig-backgrid"/>`
      : "";
  return `<svg viewBox="0 0 ${WIDTH} ${f.height}" role="img" aria-label="${esc(f.alt || describe(f))}" xmlns="http://www.w3.org/2000/svg">${grid}${renderBlocks(f)}</svg>`;
}

/** The figure as it appears in a post. */
export function renderFigure(f: Figure, attrs = ""): string {
  return `<figure class="fig fig--${f.background}"${attrs}><div class="fig__scroll" tabindex="0" role="region" aria-label="Figure${f.caption ? `: ${esc(f.caption)}` : ""}">${renderSvg(f)}</div>${f.caption ? `<figcaption>${esc(f.caption)}</figcaption>` : ""}</figure>`;
}

/** What the figure says, for people who can't see it. Used when no alt text
 *  was written; charts read out their numbers. */
export function describe(f: Figure): string {
  const nameOf = (e: End) => {
    const b = typeof e === "string" ? f.blocks.find((x) => x.id === e) : null;
    return b
      ? ("label" in b && b.label) || ("title" in b && b.title) || ("text" in b && b.text) || b.kind
      : "";
  };
  return f.blocks
    .map((b) => {
      if (isChart(b)) {
        const series =
          b.kind === "donut" || b.kind === "progress" ? b.series.slice(0, 1) : b.series;
        const data = series.map(
          (s) =>
            `${b.series.length > 1 ? `${s.name}: ` : ""}${b.labels.map((l, i) => `${l} ${formatNumber(s.values[i] ?? 0, b.unit)}`).join(", ")}`
        );
        return `${b.title || `${b.kind} chart`} (${b.kind} chart). ${data.join("; ")}.`;
      }
      if (b.kind === "stat") return `${b.value} ${b.label}.`;
      if (b.kind === "text") return b.text;
      if (b.kind === "arrow") {
        const [from, to] = [nameOf(b.from), nameOf(b.to)];
        return from && to ? `${from} to ${to}${b.label ? ` (${b.label})` : ""}.` : "";
      }
      if (b.kind === "browser" || b.kind === "terminal") return `${b.title} ${b.text}`.trim();
      if (isShape(b))
        return [b.label, b.sub].filter(Boolean).join(": ") + (b.label || b.sub ? "." : "");
      return "";
    })
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ");
}

/** For places that can't draw it, such as a feed reader. */
export const figureAsText = (f: Figure) =>
  `<p><em>${esc([f.caption, f.alt || describe(f)].filter(Boolean).join(" "))}</em></p>`;
