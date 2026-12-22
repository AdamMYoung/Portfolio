import { ICONS } from "./cover-icons.ts";
import {
  H,
  PALETTES,
  type Palette,
  paletteOf,
  random,
  SCENES,
  sceneOf,
  W,
} from "./cover-scenes.ts";

export { H, W } from "./cover-scenes.ts";

/** A cover image is this much data; everything else is drawn from it. */
export const LAYOUTS = [
  { id: "solo", name: "One big icon", max: 1 },
  { id: "row", name: "Side by side", max: 4 },
  { id: "flow", name: "Step by step", max: 4 },
  { id: "orbit", name: "Orbiting", max: 5 },
  { id: "window", name: "In a window", max: 3 },
  { id: "cards", name: "Stack of cards", max: 3 },
  { id: "pattern", name: "Repeated", max: 5 },
  { id: "none", name: "No icons", max: 0 },
] as const;
export const STYLES = [
  { id: "neon", name: "Neon" },
  { id: "tile", name: "Tile" },
  { id: "badge", name: "Badge" },
  { id: "echo", name: "Echo" },
  { id: "split", name: "Colour split" },
] as const;
export const FRAMES = [
  { id: "none", name: "None" },
  { id: "line", name: "Neon line" },
  { id: "corners", name: "Corners" },
  { id: "window", name: "Retro window" },
  { id: "tube", name: "Old monitor" },
] as const;

export type LayoutId = (typeof LAYOUTS)[number]["id"];
export type StyleId = (typeof STYLES)[number]["id"];
export type FrameId = (typeof FRAMES)[number]["id"];
export const MAX_ICONS = 5;

export type Cover = {
  scene: string;
  palette: string;
  /** In the order they were picked: the first is the main one. */
  icons: string[];
  layout: LayoutId;
  style: StyleId;
  frame: FrameId;
  /** Icon size, 0.6 to 1.4. */
  size: number;
  /** How strongly the background shows, 0.2 to 1. */
  depth: number;
  scanlines: boolean;
  /** Words on the image. Empty for none, which suits the top of a post. */
  title: string;
  label: string;
  seed: number;
};

export const DEFAULT_COVER: Cover = {
  scene: "horizon",
  palette: "synthwave",
  icons: ["terminal"],
  layout: "solo",
  style: "neon",
  frame: "none",
  size: 1,
  depth: 0.85,
  scanlines: true,
  title: "",
  label: "",
  seed: 7,
};

const one = <T extends string>(v: unknown, all: readonly { id: T }[], d: T): T =>
  all.find((x) => x.id === v)?.id ?? d;
const num = (v: unknown, d: number, lo: number, hi: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
const words = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

/** Anything in, a complete and safe cover out. */
export function readCover(v: unknown): Cover {
  const r = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const d = DEFAULT_COVER;
  const icons = Array.isArray(r.icons)
    ? [...new Set(r.icons.filter((x): x is string => typeof x === "string" && ICONS.has(x)))]
    : d.icons;
  return {
    scene: one(r.scene, SCENES, d.scene),
    palette: one(r.palette, PALETTES, d.palette),
    icons: icons.slice(0, MAX_ICONS),
    layout: one(r.layout, LAYOUTS, d.layout),
    style: one(r.style, STYLES, d.style),
    frame: one(r.frame, FRAMES, d.frame),
    size: num(r.size, d.size, 0.6, 1.4),
    depth: num(r.depth, d.depth, 0.2, 1),
    scanlines: typeof r.scanlines === "boolean" ? r.scanlines : d.scanlines,
    title: words(r.title, 120),
    label: words(r.label, 40),
    seed: Math.floor(num(r.seed, d.seed, 0, 1e9)),
  };
}

const n = (x: number) => Math.round(x * 10) / 10;
const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);

/* ---- Icons ----------------------------------------------------------- */

const COLOURS = (p: Palette) => [p.a, p.b, p.c, p.a, p.b];

/** One icon centred on x, y, about `s` across. */
function icon(
  id: string,
  x: number,
  y: number,
  s: number,
  col: string,
  p: Palette,
  style: StyleId
) {
  const d = ICONS.get(id)?.d;
  if (!d) return "";
  // Tiles and badges keep the icon inside a shape, so it is drawn smaller.
  const inner = style === "tile" ? 0.58 : style === "badge" ? 0.54 : 1;
  const k = (s * inner) / 24;
  const thick = style === "tile" || style === "badge" ? 1.5 : 1.25;
  const line = (stroke: string, w: number, o = 1, extra = "", dx = 0, dy = 0) =>
    `<path transform="translate(${n(x - 12 * k + dx)} ${n(y - 12 * k + dy)}) scale(${Math.round(k * 1000) / 1000})" d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}" ${extra}/>`;
  const glow = line(col, thick * 1.9, 0.85, 'filter="url(#glow)"');

  if (style === "tile") {
    const r = s * 0.16;
    const box = `x="${n(x - s / 2)}" y="${n(y - s / 2)}" width="${n(s)}" height="${n(s)}" rx="${n(r)}"`;
    return `<rect ${box} fill="${col}" opacity=".5" filter="url(#wide)"/><rect ${box} fill="${p.bg[0]}" fill-opacity=".92"/><rect ${box} fill="${col}" fill-opacity=".16" stroke="${col}" stroke-width="${n(Math.max(2.5, s / 65))}"/>${line(p.ink, thick)}`;
  }
  if (style === "badge")
    return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(s / 2)}" fill="${col}" opacity=".6" filter="url(#wide)"/><circle cx="${n(x)}" cy="${n(y)}" r="${n(s / 2)}" fill="${col}"/><circle cx="${n(x)}" cy="${n(y)}" r="${n(s / 2 - s / 22)}" fill="none" stroke="${p.bg[0]}" stroke-width="${n(Math.max(1.5, s / 110))}" opacity=".5"/>${line(p.bg[0], thick * 1.15)}`;
  if (style === "echo") {
    const other = col === p.b ? p.a : p.b;
    return `${[5, 4, 3, 2, 1].map((j) => line(j % 2 ? other : col, thick * 0.8, n(0.62 - j * 0.1), "", j * s * 0.034, j * s * 0.034)).join("")}${line(p.bg[0], thick * 3, 0.9)}${glow}${line(p.ink, thick)}`;
  }
  if (style === "split") {
    const o = s * 0.022;
    return `<g style="mix-blend-mode:screen">${line(p.a, thick * 1.15, 0.95, "", -o, 0)}${line(p.b, thick * 1.15, 0.95, "", o, o * 0.4)}</g>${line(p.ink, thick * 0.55)}`;
  }
  return `${line(p.bg[0], thick * 3.6, 0.55)}${glow}${line(col, thick * 1.25)}${line(p.ink, thick * 0.6)}`;
}

/** Everything but the background, placed in the space the words leave free. */
function art(c: Cover, p: Palette) {
  const layout = LAYOUTS.find((l) => l.id === c.layout);
  const ids = c.icons.slice(0, layout?.max ?? 0);
  if (!ids.length) return "";
  const cols = COLOURS(p);
  const side = c.title || c.label;
  const cx = side ? 905 : W / 2;
  const room = side ? 500 : 1040;
  const cy = H / 2;
  const put = (id: string, k: number, x: number, y: number, s: number) =>
    icon(id, x, y, s, cols[k % cols.length] ?? p.a, p, c.style);

  if (c.layout === "row" || c.layout === "flow") {
    const s = Math.min(250, (room / ids.length) * 0.72) * c.size;
    const step = Math.min(room / ids.length, Math.max(s * 1.5, 250));
    const x0 = cx - (step * (ids.length - 1)) / 2;
    const joins =
      c.layout === "flow"
        ? ids
            .slice(1)
            .map((_, k) => {
              const from = x0 + k * step + s * 0.6;
              const to = x0 + (k + 1) * step - s * 0.6;
              if (to - from < 14) return "";
              const h = Math.min(14, (to - from) / 3);
              return `<path d="M${n(from)} ${cy}H${n(to)}M${n(to - h)} ${n(cy - h * 0.8)}L${n(to)} ${cy}l${n(-h)} ${n(h * 0.8)}" fill="none" stroke="${p.ink}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>`;
            })
            .join("")
        : "";
    return joins + ids.map((id, k) => put(id, k, x0 + k * step, cy, s)).join("");
  }
  if (c.layout === "orbit") {
    const [main, ...rest] = ids;
    if (!main) return "";
    const rx = side ? 215 : 370;
    const ry = side ? 215 : 205;
    const moons = rest.map((id, k) => {
      // Two sit either side, more spread evenly round, starting top left.
      const t =
        rest.length === 1
          ? -0.6
          : rest.length === 2
            ? [Math.PI * 1.12, -0.12 * Math.PI][k]
            : -Math.PI * 0.78 + (k / rest.length) * Math.PI * 2;
      return put(id, k + 1, cx + Math.cos(t ?? 0) * rx, cy + Math.sin(t ?? 0) * ry, 108 * c.size);
    });
    return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${p.a}" stroke-width="2.5" stroke-dasharray="3 12" stroke-linecap="round" opacity=".8"/>${put(main, 0, cx, cy, 235 * c.size)}${moons.join("")}`;
  }
  if (c.layout === "window") {
    const w = side ? 470 : 640;
    const h = side ? 350 : 400;
    const s = Math.min(230, (w / ids.length) * 0.62) * c.size;
    const step = w / ids.length;
    return `${chrome(cx - w / 2, cy - h / 2, w, h, p, 0.9)}${ids
      .map((id, k) => put(id, k, cx + (k - (ids.length - 1) / 2) * step * 0.9, cy + 20, s))
      .join("")}`;
  }
  if (c.layout === "cards") {
    const s = (side ? 300 : 340) * Math.min(c.size, 1.25);
    const list = ids
      .map((id, k) => ({ id, k, at: k ? (k % 2 ? -1 : 1) : 0 }))
      .sort((q, r) => r.k - q.k);
    return list
      .map(({ id, k, at }) => {
        const x = cx + at * s * (side ? 0.42 : 0.72);
        const y = cy + (at ? 18 : 0);
        const col = cols[k % cols.length] ?? p.a;
        const [cw, ch] = [s * 0.8, s];
        const box = `x="${n(x - cw / 2)}" y="${n(y - ch / 2)}" width="${n(cw)}" height="${n(ch)}" rx="16"`;
        return `<g transform="rotate(${at * 9} ${n(x)} ${n(y)})"><rect ${box} fill="${col}" opacity=".45" filter="url(#wide)"/><rect ${box} fill="${p.bg[0]}"/><rect ${box} fill="${col}" fill-opacity=".13" stroke="${col}" stroke-width="4"/>${icon(id, x, y, s * 0.5, col, p, c.style)}</g>`;
      })
      .join("");
  }
  if (c.layout === "pattern") {
    const s = 74 * c.size;
    const [gx, gy] = [s * 1.95, s * 1.75];
    const x0 = side ? 660 : 0;
    let out = "";
    let k = 0;
    for (let row = 0, y = gy * 0.42; y < H + s * 0.4; y += gy, row++)
      for (let x = x0 + (row % 2 ? gx * 0.5 : 0) + gx * 0.3; x < W + s * 0.4; x += gx, k++) {
        const at = (k + row) % ids.length;
        out += put(ids[at] ?? "", at, x, y, s);
      }
    return out;
  }
  return put(ids[0] ?? "", 0, cx, cy, (side ? 350 : 380) * c.size);
}

/** The site's own window: a gradient title bar and three buttons. */
function chrome(x: number, y: number, w: number, h: number, p: Palette, o: number) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${p.b}" opacity=".5" filter="url(#wide)"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${p.bg[0]}" fill-opacity="${o}" stroke="${p.a}" stroke-width="3"/><rect x="${x + 5}" y="${y + 5}" width="${w - 10}" height="36" rx="4" fill="url(#bar)"/>${[0, 1, 2].map((k) => `<rect x="${x + w - 38 - k * 30}" y="${y + 13}" width="22" height="20" rx="3" fill="${p.bg[0]}" stroke="${p.ink}" stroke-opacity=".6" stroke-width="1.5"/>`).join("")}<path d="M${x + w - 32} ${y + 18}l10 10m0-10l-10 10M${x + w - 62} ${y + 18}h10v9h-10zM${x + w - 92} ${y + 27}h10" fill="none" stroke="${p.ink}" stroke-width="2"/>`;
}

/* ---- Words ----------------------------------------------------------- */

/** Every letter of the display face is 0.4 em wide, so lines can be measured
 *  without a browser. */
const LETTER = 0.4;

/** Words into lines of at most `max` letters; null if one word is too long. */
function wrap(text: string, max: number) {
  const lines: string[] = [];
  for (const w of text.trim().split(/\s+/)) {
    if (w.length > max) return null;
    const last = lines.at(-1);
    if (last !== undefined && last.length + 1 + w.length <= max)
      lines[lines.length - 1] = `${last} ${w}`;
    else lines.push(w);
  }
  return lines;
}

export function fitTitle(text: string, width: number, height: number) {
  for (let size = 132; size > 40; size -= 4) {
    const lines = wrap(text, Math.floor(width / (size * LETTER)));
    if (lines && lines.length * size * 0.88 <= height) return { size, lines };
  }
  const max = Math.floor(width / (40 * LETTER));
  const cut = text.length > max * 9 ? `${text.slice(0, max * 9 - 1)}…` : text;
  return {
    size: 40,
    lines: cut.match(new RegExp(`.{1,${max}}`, "g")) ?? [],
  };
}

function type(c: Cover, p: Palette, alone: boolean) {
  const title = c.title.trim();
  const label = c.label.trim();
  if (!title && !label) return "";
  const x = alone ? W / 2 : 76;
  const anchor = alone ? "middle" : "start";
  const { size, lines } = title
    ? fitTitle(title, alone ? 1000 : 560, 400)
    : { size: 0, lines: [] as string[] };
  const lh = size * 0.88;
  const tall = lines.length * lh + (label ? 52 : 0);
  let y = (H - tall) / 2;
  const tag = label
    ? `<text x="${x}" y="${n(y + 24)}" text-anchor="${anchor}" font-family="'IBM Plex Mono', monospace" font-weight="600" font-size="25" letter-spacing="4" fill="${p.a}">${esc(label.toUpperCase())}</text>`
    : "";
  if (label) y += 52;
  const line = (extra: string) =>
    lines
      .map(
        (l, k) =>
          `<text x="${x}" y="${n(y + k * lh + size * 0.72)}" text-anchor="${anchor}" font-family="VT323, monospace" font-size="${size}" ${extra}>${esc(l)}</text>`
      )
      .join("");
  return `${tag}<g filter="url(#halo)" opacity=".85">${line(`fill="${p.b}"`)}</g>${line(`fill="${p.ink}"`)}`;
}

/* ---- The whole image -------------------------------------------------- */

function frame(c: Cover, p: Palette) {
  if (c.frame === "line")
    return `<rect x="22" y="22" width="${W - 44}" height="${H - 44}" rx="10" fill="none" stroke="${p.a}" stroke-width="7" filter="url(#soft)"/><rect x="22" y="22" width="${W - 44}" height="${H - 44}" rx="10" fill="none" stroke="${p.ink}" stroke-width="2.5"/>`;
  if (c.frame === "corners") {
    const [a, l] = [30, 64];
    return `<path d="M${a} ${a + l}V${a}h${l}M${W - a - l} ${a}h${l}v${l}M${W - a} ${H - a - l}v${l}h${-l}M${a + l} ${H - a}h${-l}v${-l}" fill="none" stroke="${p.a}" stroke-width="6" stroke-linecap="square"/>`;
  }
  if (c.frame === "window")
    return `<path fill-rule="evenodd" d="M0 0H${W}V${H}H0zM14 58H${W - 14}V${H - 14}H14z" fill="${p.bg[0]}"/><rect x="14" y="12" width="${W - 28}" height="38" rx="3" fill="url(#bar)"/>${[0, 1, 2].map((k) => `<rect x="${W - 48 - k * 34}" y="19" width="26" height="24" rx="3" fill="${p.bg[0]}" stroke="${p.ink}" stroke-opacity=".6" stroke-width="1.5"/>`).join("")}<path d="M${W - 41} 25l12 12m0-12l-12 12M${W - 75} 25h12v11h-12zM${W - 109} 36h12" fill="none" stroke="${p.ink}" stroke-width="2"/><rect x="14" y="58" width="${W - 28}" height="${H - 72}" fill="none" stroke="${p.a}" stroke-width="2"/><rect x="3" y="3" width="${W - 6}" height="${H - 6}" fill="none" stroke="${p.a}" stroke-opacity=".6" stroke-width="3"/>`;
  if (c.frame === "tube")
    return `<path fill-rule="evenodd" d="M0 0H${W}V${H}H0zM60 40Q600 14 1140 40Q1176 44 1178 78Q1192 315 1178 552Q1176 586 1140 590Q600 616 60 590Q24 586 22 552Q8 315 22 78Q24 44 60 40z" fill="#0d0d13"/><path d="M60 40Q600 14 1140 40Q1176 44 1178 78Q1192 315 1178 552Q1176 586 1140 590Q600 616 60 590Q24 586 22 552Q8 315 22 78Q24 44 60 40z" fill="none" stroke="${p.a}" stroke-opacity=".5" stroke-width="3"/><path d="M90 66Q420 44 640 52Q360 90 150 250Q70 300 60 190Q56 84 90 66z" fill="#fff" opacity=".05"/>`;
  return "";
}

/** The cover as an SVG. `fonts` is CSS to carry inside it, needed when it is
 *  turned into an image, which can't see the page's own fonts. */
export function renderCover(cover: Cover, fonts = ""): string {
  const c = readCover(cover);
  const p = paletteOf(c.palette) ?? (PALETTES[0] as Palette);
  const scene = sceneOf(c.scene)?.draw(p, random(c.seed)) ?? "";
  const drawn = art(c, p);
  const type_ = type(c, p, !drawn);
  // Cards, windows, tiles and badges bring their own backing.
  const solid = ["cards", "window"].includes(c.layout) || ["tile", "badge"].includes(c.style);
  // Quieten the background behind words and icons, so both stay readable.
  const veil = type_
    ? drawn
      ? `<rect width="${W}" height="${H}" fill="url(#left)"/>`
      : `<rect width="${W}" height="${H}" fill="url(#middle)"/>`
    : drawn && c.layout !== "pattern"
      ? `<rect width="${W}" height="${H}" fill="url(#middle)" opacity="${solid ? 0.35 : 0.75}"/>`
      : "";
  const stop = (o: number, col: string, a = 1) =>
    `<stop offset="${o}" stop-color="${col}" stop-opacity="${a}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${fonts ? `<style>${fonts}</style>` : ""}<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${stop(0, p.bg[0])}${stop(0.55, p.bg[1])}${stop(1, p.bg[2])}</linearGradient><radialGradient id="g1" cx=".82" cy="0" r=".7">${stop(0, p.b, 0.34)}${stop(1, p.b, 0)}</radialGradient><radialGradient id="g2" cx=".05" cy="1" r=".7">${stop(0, p.a, 0.26)}${stop(1, p.a, 0)}</radialGradient><radialGradient id="middle" cx=".5" cy=".5" r=".6">${stop(0, p.bg[0], 0.86)}${stop(0.55, p.bg[0], 0.45)}${stop(1, p.bg[0], 0)}</radialGradient><linearGradient id="left">${stop(0, p.bg[0], 0.94)}${stop(0.5, p.bg[0], 0.8)}${stop(1, p.bg[0], 0.35)}</linearGradient><radialGradient id="edge" cx=".5" cy=".5" r=".75">${stop(0.6, "#000", 0)}${stop(1, "#000", 0.6)}</radialGradient><linearGradient id="bar">${stop(0, p.b)}${stop(1, p.a, 0.55)}</linearGradient><pattern id="scan" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="2.5" fill="#000" opacity=".2"/></pattern><filter id="soft" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="5"/></filter><filter id="glow" x="-50%" y="-50%" width="200%" height="200%" filterUnits="objectBoundingBox"><feGaussianBlur stdDeviation="${c.layout === "pattern" ? 0.7 : 0.9}"/></filter><filter id="halo" x="-10%" y="-20%" width="120%" height="140%"><feGaussianBlur stdDeviation="9"/></filter><filter id="wide" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="26"/></filter></defs><rect width="${W}" height="${H}" fill="url(#sky)"/><rect width="${W}" height="${H}" fill="url(#g1)"/><rect width="${W}" height="${H}" fill="url(#g2)"/><g opacity="${c.depth}">${scene}</g>${veil}${drawn}${type_}<rect width="${W}" height="${H}" fill="url(#edge)"/>${c.scanlines ? `<rect width="${W}" height="${H}" fill="url(#scan)"/>` : ""}${frame(c, p)}</svg>`;
}

/* ---- Keeping the recipe in the picture --------------------------------- */

const KEY = "blog-cover";
const CRC = Array.from({ length: 256 }, (_, i) => {
  let c = i;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (bytes: Uint8Array) =>
  (bytes.reduce((c, b) => (CRC[(c ^ b) & 255] ?? 0) ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;
const isPng = (b: Uint8Array) => b.length > 33 && b[0] === 137 && b[1] === 80 && b[2] === 78;

const isJpeg = (b: Uint8Array) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

/** `file` with `extra` put in at `at`. */
function insert(file: Uint8Array, at: number, extra: Uint8Array) {
  const out = new Uint8Array(file.length + extra.length);
  out.set(file.subarray(0, at));
  out.set(extra, at);
  out.set(file.subarray(at), at + extra.length);
  return out;
}

/** Adds the recipe to a PNG (a text chunk) or a JPEG (a comment), so the cover
 *  can be opened again. Anything else comes back as it was. */
export function withRecipe(file: Uint8Array, cover: Cover): Uint8Array {
  // Escaped to plain ASCII, which is all a PNG text chunk may hold.
  const text = `${KEY}\0${JSON.stringify(cover).replace(
    /[^\x20-\x7e]/g,
    (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`
  )}`;
  if (isJpeg(file)) {
    const body = new TextEncoder().encode(text);
    const size = body.length + 2;
    // Straight after the start marker.
    return insert(file, 2, new Uint8Array([0xff, 0xfe, size >> 8, size & 255, ...body]));
  }
  if (!isPng(file)) return file;
  const body = new TextEncoder().encode(`tEXt${text}`);
  const chunk = new Uint8Array(body.length + 8);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, body.length - 4);
  chunk.set(body, 4);
  view.setUint32(body.length + 4, crc(body));
  // Straight after the header chunk, which is always the first 33 bytes.
  return insert(file, 33, chunk);
}

const fromText = (bytes: Uint8Array): Cover | null => {
  const text = new TextDecoder("latin1").decode(bytes);
  if (!text.startsWith(`${KEY}\0`)) return null;
  try {
    return readCover(JSON.parse(text.slice(KEY.length + 1)));
  } catch {
    return null;
  }
};

/** The recipe of a cover made here, or null for any other image. */
export function recipeOf(file: Uint8Array): Cover | null {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  if (isJpeg(file)) {
    for (let at = 2; at + 4 <= file.length && file[at] === 0xff; ) {
      const size = view.getUint16(at + 2);
      if (file[at + 1] === 0xda || at + 2 + size > file.length) return null;
      const found = file[at + 1] === 0xfe ? fromText(file.subarray(at + 4, at + 2 + size)) : null;
      if (found) return found;
      at += 2 + size;
    }
    return null;
  }
  if (!isPng(file)) return null;
  for (let at = 8; at + 12 <= file.length; ) {
    const size = view.getUint32(at);
    const kind = String.fromCharCode(...file.subarray(at + 4, at + 8));
    if (kind === "IEND" || at + 12 + size > file.length) return null;
    const found = kind === "tEXt" ? fromText(file.subarray(at + 8, at + 8 + size)) : null;
    if (found) return found;
    at += 12 + size;
  }
  return null;
}
