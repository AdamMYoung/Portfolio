/** What goes behind a cover's icons. Each scene is drawn from the palette and a
 *  seeded random source, so the same cover always comes out the same, and a new
 *  seed gives a new arrangement. Canvas: 1200 × 630, the shape shared links use. */
export const W = 1200;
export const H = 630;

export type Palette = {
  id: string;
  name: string;
  /** Sky, top to bottom. */
  bg: [string, string, string];
  /** Main line, second line, and the odd highlight. */
  a: string;
  b: string;
  c: string;
  /** Words, and the hot core of neon lines. */
  ink: string;
};
const pal = (
  id: string,
  name: string,
  bg: [string, string, string],
  a: string,
  b: string,
  c: string,
  ink = "#ffffff"
): Palette => ({ id, name, bg, a, b, c, ink });

/** The first few are the site's own colours and its other themes. */
export const PALETTES: Palette[] = [
  pal("synthwave", "Synthwave", ["#05010f", "#140a33", "#3a0f5c"], "#2de2e6", "#ff2e97", "#ffce54"),
  pal("magenta", "Hot pink", ["#0b0116", "#26063a", "#5a0b4e"], "#ff5cc8", "#a56bff", "#2de2e6"),
  pal("cyan", "Deep cyan", ["#02060f", "#06182e", "#0b3a50"], "#2de2e6", "#6bdef0", "#ff5cc8"),
  pal("violet", "Ultraviolet", ["#06010f", "#170b3d", "#36168a"], "#a56bff", "#6bdef0", "#ff5cc8"),
  pal(
    "sunset",
    "Sunset",
    ["#12031f", "#4a0f4f", "#b8325f"],
    "#ffd166",
    "#ff6ac1",
    "#ff8f6a",
    "#fff6ea"
  ),
  pal(
    "amber",
    "Amber CRT",
    ["#0a0500", "#1f1200", "#3d2400"],
    "#ffb000",
    "#ff7a1a",
    "#ffe3ad",
    "#fff3d6"
  ),
  pal(
    "phosphor",
    "Green phosphor",
    ["#010a03", "#04200f", "#07401d"],
    "#33ff66",
    "#a6ff2e",
    "#c9ffd8",
    "#efffF3"
  ),
  pal(
    "ice",
    "Blue phosphor",
    ["#020812", "#0b1c3a", "#15407a"],
    "#8fc7ff",
    "#4d9dff",
    "#d9ecff",
    "#f3f9ff"
  ),
  pal(
    "ember",
    "Ember",
    ["#0d0205", "#300812", "#66131a"],
    "#ff6a3d",
    "#ffce54",
    "#ff2e97",
    "#fff1e8"
  ),
  pal(
    "heather",
    "Heather moor",
    ["#0a0714", "#281a45", "#5b3a73"],
    "#d9a7ff",
    "#7fe0b0",
    "#ffce54",
    "#fbf4ff"
  ),
  pal(
    "forest",
    "Pine night",
    ["#020a0c", "#06221f", "#0d4038"],
    "#4df0b4",
    "#2de2e6",
    "#ffd166",
    "#effff8"
  ),
  pal("candy", "Vaporwave", ["#1a0f3d", "#4b2a8a", "#b05cc0"], "#8ff7ff", "#ffb3e6", "#fff3a6"),
  pal("mono", "Moonlight", ["#07070c", "#14141f", "#2b2b3d"], "#d7d7e6", "#8d8dab", "#ff2e97"),
];

export type Rnd = () => number;
/** Small, fast, repeatable: mulberry32. */
export function random(seed: number): Rnd {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const n = (x: number) => Math.round(x * 10) / 10;
const range = (count: number) => Array.from({ length: count }, (_, k) => k);
const poly = (pts: [number, number][]) => pts.map(([x, y]) => `${n(x)} ${n(y)}`).join("L");

const stars = (r: Rnd, p: Palette, count: number, maxY = H) =>
  range(count)
    .map(() => {
      const big = r() < 0.08;
      return `<circle cx="${n(r() * W)}" cy="${n(r() * maxY)}" r="${n(big ? 1.8 + r() : 0.5 + r() * 0.8)}" fill="${big ? p.a : p.ink}" opacity="${n(0.25 + r() * 0.7)}"/>`;
    })
    .join("");

function floor(p: Palette, y: number) {
  const across = range(12).map((k) => {
    const yy = y + (H - y) * (k / 11) ** 2.2;
    return `M0 ${n(yy)}H${W}`;
  });
  const away = range(33).map((k) => {
    const x = (k - 16) * 34;
    return `M${n(W / 2 + x)} ${y}L${n(W / 2 + x * 8)} ${H}`;
  });
  return `<path d="${across.join("")}${away.join("")}" fill="none" stroke="${p.b}" stroke-width="1.6" opacity=".6"/><path d="M0 ${y}H${W}" stroke="${p.b}" stroke-width="3" filter="url(#soft)"/><path d="M0 ${y}H${W}" stroke="${p.ink}" stroke-width="1.2" opacity=".8"/>`;
}

/** A jagged ridge line by midpoint displacement. */
function ridge(r: Rnd, y: number, rough: number): [number, number][] {
  let pts: [number, number][] = [
    [0, y + (r() - 0.5) * rough],
    [W, y + (r() - 0.5) * rough],
  ];
  let amp = rough;
  for (let k = 0; k < 7; k++) {
    pts = pts.flatMap((q, j): [number, number][] => {
      const next = pts[j + 1];
      return next ? [q, [(q[0] + next[0]) / 2, (q[1] + next[1]) / 2 + (r() - 0.62) * amp]] : [q];
    });
    amp *= 0.56;
  }
  return pts;
}

/** A wobbly closed loop, `k` rings out from its middle. */
function loop(cx: number, cy: number, size: number, wobble: number[]) {
  const pts = range(48).map((j) => {
    const t = (j / 48) * Math.PI * 2;
    const w = wobble.reduce((s, v, m) => s + Math.sin(t * (m + 2) + v * 7) * v * 0.16, 1);
    return [cx + Math.cos(t) * size * w * 1.35, cy + Math.sin(t) * size * w] as [number, number];
  });
  return `M${poly(pts)}Z`;
}

const sun = (p: Palette, cx: number, cy: number, r: number) => {
  const slits = range(6)
    .map((k) => {
      const y = cy + r * (0.12 + k * 0.155);
      return `<rect x="${cx - r}" y="${n(y)}" width="${r * 2}" height="${3 + k * 2.6}" fill="#000"/>`;
    })
    .join("");
  return `<defs><linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.c}"/><stop offset=".55" stop-color="${p.b}"/><stop offset="1" stop-color="${p.b}" stop-opacity=".75"/></linearGradient><mask id="slits"><circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff"/>${slits}</mask></defs><circle cx="${cx}" cy="${cy}" r="${r * 1.12}" fill="${p.b}" opacity=".45" filter="url(#wide)"/><rect x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" fill="url(#sun)" mask="url(#slits)"/>`;
};

export type Scene = {
  id: string;
  name: string;
  find: string;
  draw: (p: Palette, r: Rnd) => string;
};

export const SCENES: Scene[] = [
  {
    id: "horizon",
    name: "Neon horizon",
    find: "sun grid synthwave retro",
    draw: (p, r) => stars(r, p, 90, 400) + sun(p, W / 2, 330, 210) + floor(p, 440),
  },
  {
    id: "grid",
    name: "Grid floor",
    find: "perspective retro stars",
    draw: (p, r) => stars(r, p, 130, 420) + floor(p, 420),
  },
  {
    id: "peaks",
    name: "Mountain ridges",
    find: "hills hiking outdoors trail",
    draw: (p, r) => {
      const far = range(4).map((k) => {
        const pts = ridge(r, 350 + k * 70, 330 - k * 55);
        const line = poly(pts);
        return `<path d="M0 ${H}L${line}L${W} ${H}Z" fill="${p.bg[k < 2 ? 1 : 0]}" opacity="${n(0.75 + k * 0.08)}"/><path d="M${line}" fill="none" stroke="${k % 2 ? p.b : p.a}" stroke-width="${1.2 + k * 0.6}" opacity="${n(0.4 + k * 0.17)}"/>`;
      });
      return `${stars(r, p, 90, 330)}<circle cx="930" cy="150" r="58" fill="${p.c}" opacity=".85"/><circle cx="930" cy="150" r="80" fill="${p.c}" opacity=".35" filter="url(#wide)"/>${far.join("")}`;
    },
  },
  {
    id: "contours",
    name: "Contour map",
    find: "topographic maps hills elevation",
    draw: (p, r) =>
      range(4)
        .map((h) => {
          const cx = 120 + ((h * 0.29 + r() * 0.14) % 1) * 1000;
          const cy = 90 + r() * 450;
          const wob = range(4).map(() => r());
          return range(9)
            .map(
              (k) =>
                `<path d="${loop(cx, cy, 26 + k * 30, wob)}" fill="none" stroke="${k % 4 ? p.a : p.b}" stroke-width="${k % 4 ? 1.3 : 2.6}" opacity="${n(0.75 - k * 0.055)}"/>`
            )
            .join("");
        })
        .join(""),
  },
  {
    id: "pines",
    name: "Pine forest",
    find: "trees outdoors nature woods",
    draw: (p, r) => {
      const row = (y: number, size: number, fill: string, line: string, o: number) =>
        range(Math.ceil(W / (size * 0.5)) + 2)
          .map((k) => {
            const h = size * (0.8 + r() * 0.7);
            const x = k * size * 0.5 - size * 0.3 + r() * size * 0.2;
            const w = h * 0.24;
            const top = y - h;
            const pts: [number, number][] = [
              [x, top],
              [x + w * 0.5, top + h * 0.33],
              [x + w * 0.28, top + h * 0.33],
              [x + w * 0.8, top + h * 0.66],
              [x + w * 0.45, top + h * 0.66],
              [x + w, y],
              [x - w, y],
              [x - w * 0.45, top + h * 0.66],
              [x - w * 0.8, top + h * 0.66],
              [x - w * 0.28, top + h * 0.33],
              [x - w * 0.5, top + h * 0.33],
            ];
            return `<path d="M${poly(pts)}Z" fill="${fill}" stroke="${line}" stroke-width="1.3" stroke-opacity="${o}"/>`;
          })
          .join("");
      return `${stars(r, p, 100, 330)}<circle cx="260" cy="150" r="60" fill="${p.c}" opacity=".85"/><circle cx="260" cy="150" r="84" fill="${p.c}" opacity=".3" filter="url(#wide)"/>${row(500, 150, p.bg[2], p.a, 0.3)}${row(575, 180, p.bg[1], p.a, 0.5)}${row(660, 220, p.bg[0], p.b, 0.75)}`;
    },
  },
  {
    id: "stars",
    name: "Starfield",
    find: "space night sky",
    draw: (p, r) =>
      stars(r, p, 340) +
      range(4)
        .map(() => {
          const x = 100 + r() * 900;
          const y = 40 + r() * 420;
          const l = 90 + r() * 130;
          return `<path d="M${n(x)} ${n(y)}l${n(l)} ${n(-l * 0.4)}" stroke="${r() < 0.5 ? p.a : p.b}" stroke-width="2" stroke-linecap="round" opacity=".7"/><circle cx="${n(x)}" cy="${n(y)}" r="3" fill="${p.ink}"/>`;
        })
        .join(""),
  },
  {
    id: "orbits",
    name: "Orbits",
    find: "rings planets space circles",
    draw: (p, r) =>
      stars(r, p, 120) +
      range(6)
        .map((k) => {
          const rx = 170 + k * 95;
          const t = r() * Math.PI * 2;
          const col = k % 2 ? p.b : p.a;
          return `<ellipse cx="600" cy="315" rx="${rx}" ry="${n(rx * 0.52)}" fill="none" stroke="${col}" stroke-width="1.6" opacity="${n(0.75 - k * 0.09)}" ${k % 3 === 2 ? 'stroke-dasharray="4 10"' : ""}/><circle cx="${n(600 + Math.cos(t) * rx)}" cy="${n(315 + Math.sin(t) * rx * 0.52)}" r="${n(6 + r() * 9)}" fill="${k % 3 ? col : p.c}"/>`;
        })
        .join(""),
  },
  {
    id: "network",
    name: "Network",
    find: "nodes graph distributed connections",
    draw: (p, r) => {
      const pts = range(46).map(() => [r() * W, r() * H] as [number, number]);
      const lines = pts.flatMap((q, k) =>
        pts
          .slice(k + 1)
          .filter((o) => Math.hypot(q[0] - o[0], q[1] - o[1]) < 190)
          .map((o) => `M${poly([q, o])}`)
      );
      return `<path d="${lines.join("")}" stroke="${p.a}" stroke-width="1.3" opacity=".4" fill="none"/>${pts
        .map(
          ([x, y], k) =>
            `<circle cx="${n(x)}" cy="${n(y)}" r="${k % 7 ? 4 : 9}" fill="${k % 7 ? p.a : p.b}" opacity=".9"/>${k % 7 ? "" : `<circle cx="${n(x)}" cy="${n(y)}" r="17" fill="none" stroke="${p.b}" opacity=".5"/>`}`
        )
        .join("")}`;
    },
  },
  {
    id: "circuit",
    name: "Circuit board",
    find: "chip hardware electronics tracks",
    draw: (p, r) =>
      range(44)
        .map((k) => {
          let x = Math.round((r() * W) / 30) * 30;
          let y = Math.round((r() * H) / 30) * 30;
          const from = [x, y];
          let d = `M${x} ${y}`;
          let [dx, dy] = [
            [1, 0],
            [0, 1],
            [-1, 0],
            [0, -1],
          ][Math.floor(r() * 4)] as [number, number];
          for (let s = 0; s < 3; s++) {
            const l = 30 * (1 + Math.floor(r() * 5));
            x += dx * l;
            y += dy * l;
            d += `L${x} ${y}`;
            // Tracks turn through 45 degrees, like real ones.
            const turn = r() < 0.5 ? 1 : -1;
            [dx, dy] = dx && dy ? (r() < 0.5 ? [dx, 0] : [0, dy]) : dx ? [dx, turn] : [turn, dy];
          }
          const col = k % 4 ? p.a : p.b;
          return `<path d="${d}" fill="none" stroke="${col}" stroke-width="2.4" stroke-linejoin="round" opacity=".5"/><circle cx="${from[0]}" cy="${from[1]}" r="6" fill="${p.bg[0]}" stroke="${col}" stroke-width="2.4"/><circle cx="${x}" cy="${y}" r="4" fill="${col}"/>`;
        })
        .join(""),
  },
  {
    id: "code",
    name: "Lines of code",
    find: "editor programming text syntax",
    draw: (p, r) => {
      let out = "";
      let indent = 0;
      for (let y = 28; y < H; y += 30) {
        indent = Math.max(0, Math.min(5, indent + Math.floor(r() * 3) - 1));
        let x = 90 + indent * 38;
        out += `<rect x="36" y="${y}" width="22" height="9" rx="4.5" fill="${p.ink}" opacity=".16"/>`;
        if (r() < 0.12) continue;
        for (let k = 0; k < 2 + Math.floor(r() * 6) && x < W - 80; k++) {
          const w = 28 + r() * 130;
          const col = [p.a, p.b, p.c, p.ink][Math.floor(r() * 4)];
          out += `<rect x="${n(x)}" y="${y}" width="${n(w)}" height="11" rx="5.5" fill="${col}" opacity="${n(0.24 + r() * 0.34)}"/>`;
          x += w + 16;
        }
      }
      return out;
    },
  },
  {
    id: "rain",
    name: "Digital rain",
    find: "matrix binary terminal data",
    draw: (p, r) =>
      range(60)
        .map((c) => {
          const x = c * 20 + 4;
          const head = r() * H * 1.3;
          const len = 6 + Math.floor(r() * 18);
          return range(len)
            .map((k) => {
              const y = head - k * 20;
              if (y < -10 || y > H) return "";
              return `<path d="${r() < 0.5 ? `M${x + 6} ${n(y)}v12` : `M${x + 2} ${n(y)}h8v12h-8z`}" fill="none" stroke="${k ? p.a : p.ink}" stroke-width="2.2" opacity="${n(Math.max(0.08, 0.85 - k / len))}"/>`;
            })
            .join("");
        })
        .join(""),
  },
  {
    id: "waves",
    name: "Waves",
    find: "sound sine water flow",
    draw: (p, r) =>
      range(14)
        .map((k) => {
          const f = 1.2 + r() * 1.6;
          const ph = r() * 6;
          const amp = 30 + r() * 60;
          const y = 110 + k * 32;
          const pts = range(61).map(
            (j) =>
              [
                j * 20,
                y + Math.sin((j / 60) * Math.PI * 2 * f + ph) * amp * Math.sin((j / 60) * Math.PI),
              ] as [number, number]
          );
          return `<path d="M${poly(pts)}" fill="none" stroke="${k % 3 ? p.a : p.b}" stroke-width="${k % 3 ? 1.6 : 3}" opacity="${n(0.3 + r() * 0.45)}"/>`;
        })
        .join(""),
  },
  {
    id: "equaliser",
    name: "Equaliser",
    find: "music audio bars sound guitar",
    draw: (p, r) =>
      range(40)
        .map((k) => {
          const h = 3 + Math.floor((0.25 + r() * 0.75) * 17 * (0.55 + 0.45 * Math.sin(k / 5)));
          return range(h)
            .map(
              (j) =>
                `<rect x="${k * 30 + 5}" y="${H - 22 - j * 20}" width="20" height="13" rx="2" fill="${j > 12 ? p.c : j > 7 ? p.b : p.a}" opacity="${n(0.28 + j * 0.03)}"/>`
            )
            .join("");
        })
        .join(""),
  },
  {
    id: "chart",
    name: "Rising chart",
    find: "growth analytics graph money cost metrics",
    draw: (p, r) => {
      const line = (base: number, rise: number, col: string, o: number) => {
        const pts = range(13).map(
          (k) => [k * 100, base - (k / 12) ** 1.6 * rise + (r() - 0.5) * 70] as [number, number]
        );
        return `<path d="M0 ${H}L${poly(pts)}L${W} ${H}Z" fill="${col}" opacity="${o * 0.2}"/><path d="M${poly(pts)}" fill="none" stroke="${col}" stroke-width="4" stroke-linejoin="round" opacity="${o}"/>${pts
          .map(([x, y]) => `<circle cx="${n(x)}" cy="${n(y)}" r="6" fill="${col}" opacity="${o}"/>`)
          .join("")}`;
      };
      const rules = `${range(10)
        .map((k) => `M0 ${63 * k}H${W}`)
        .join("")}${range(13)
        .map((k) => `M${k * 100} 0V${H}`)
        .join("")}`;
      return `<path d="${rules}" stroke="${p.ink}" opacity=".09"/>${line(560, 230, p.b, 0.6)}${line(520, 420, p.a, 0.85)}`;
    },
  },
  {
    id: "skyline",
    name: "City skyline",
    find: "buildings night urban",
    draw: (p, r) => {
      const row = (y: number, scale: number, fill: string, o: number) => {
        let x = -20;
        let out = "";
        while (x < W) {
          const w = (50 + r() * 70) * scale;
          const h = (110 + r() * 230) * scale;
          out += `<rect x="${n(x)}" y="${n(y - h)}" width="${n(w)}" height="${n(h)}" fill="${fill}" stroke="${p.b}" stroke-opacity="${o}" stroke-width="1.4"/>`;
          for (let wy = y - h + 14; wy < y - 10; wy += 20)
            for (let wx = x + 10; wx < x + w - 12; wx += 17)
              if (r() < 0.38)
                out += `<rect x="${n(wx)}" y="${n(wy)}" width="7" height="9" fill="${r() < 0.25 ? p.c : p.a}" opacity="${n(o * (0.5 + r() * 0.5))}"/>`;
          x += w + 5;
        }
        return out;
      };
      return `${stars(r, p, 110, 300)}${sun(p, 600, 300, 150)}${row(H, 1.25, p.bg[1], 0.4)}${row(H + 40, 0.95, p.bg[0], 0.85)}`;
    },
  },
  {
    id: "windows",
    name: "Retro windows",
    find: "desktop 90s ui popups",
    draw: (p, r) =>
      range(13)
        .map((k) => {
          const w = 170 + r() * 190;
          const h = 110 + r() * 120;
          const x = r() * (W + 100) - 120;
          const y = r() * (H + 60) - 80;
          const col = k % 3 ? p.a : p.b;
          return `<g transform="translate(${n(x)} ${n(y)})" opacity="${n(0.4 + (k / 13) * 0.5)}"><rect width="${n(w)}" height="${n(h)}" rx="5" fill="${p.bg[0]}" stroke="${col}" stroke-width="2"/><path d="M0 26H${n(w)}" stroke="${col}" stroke-width="2"/><rect x="2" y="2" width="${n(w - 4)}" height="23" fill="${col}" opacity=".28"/><circle cx="${n(w - 16)}" cy="13" r="4.5" fill="${col}"/><circle cx="${n(w - 32)}" cy="13" r="4.5" fill="${p.c}"/><path d="M16 48h${n(w * 0.55)}M16 66h${n(w * 0.7)}M16 84h${n(w * 0.4)}" stroke="${p.ink}" stroke-width="5" stroke-linecap="round" opacity=".22"/></g>`;
        })
        .join(""),
  },
  {
    id: "blueprint",
    name: "Blueprint",
    find: "plan architecture design build drawing",
    draw: (p, r) => {
      const fine = `${range(41)
        .map((k) => `M${k * 30} 0V${H}`)
        .join("")}${range(22)
        .map((k) => `M0 ${k * 30}H${W}`)
        .join("")}`;
      const bold = `${range(9)
        .map((k) => `M${k * 150} 0V${H}`)
        .join("")}${range(5)
        .map((k) => `M0 ${k * 150}H${W}`)
        .join("")}`;
      const marks = range(7)
        .map(() => {
          const x = 60 + Math.floor(r() * 7) * 150;
          const y = 60 + Math.floor(r() * 4) * 150;
          return r() < 0.5
            ? `<circle cx="${x}" cy="${y}" r="${n(30 + r() * 40)}" fill="none" stroke="${p.a}" stroke-width="2" stroke-dasharray="8 6" opacity=".7"/><path d="M${x - 12} ${y}h24M${x} ${y - 12}v24" stroke="${p.a}" stroke-width="2" opacity=".8"/>`
            : `<rect x="${x}" y="${y}" width="${n(80 + r() * 90)}" height="${n(50 + r() * 50)}" fill="none" stroke="${p.b}" stroke-width="2" opacity=".65"/>`;
        })
        .join("");
      return `<path d="${fine}" stroke="${p.a}" stroke-width="1" opacity=".14"/><path d="${bold}" stroke="${p.a}" stroke-width="1.5" opacity=".34"/>${marks}`;
    },
  },
  {
    id: "hexagons",
    name: "Hexagons",
    find: "honeycomb cells containers kubernetes",
    draw: (p, r) => {
      const s = 46;
      let out = "";
      for (let row = -1; row < 10; row++)
        for (let col = -1; col < 17; col++) {
          const x = col * s * 1.732 + (row % 2 ? s * 0.866 : 0);
          const y = row * s * 1.5;
          const hex = poly(
            range(6).map((k) => {
              const t = Math.PI / 6 + (k * Math.PI) / 3;
              return [x + Math.cos(t) * (s - 4), y + Math.sin(t) * (s - 4)] as [number, number];
            })
          );
          const v = r();
          out += `<path d="M${hex}Z" fill="${v < 0.1 ? p.b : v < 0.28 ? p.a : "none"}" fill-opacity=".26" stroke="${v < 0.1 ? p.b : p.a}" stroke-width="1.5" opacity="${n(0.25 + v * 0.45)}"/>`;
        }
      return out;
    },
  },
  {
    id: "cubes",
    name: "Isometric blocks",
    find: "boxes containers data storage building",
    draw: (p, r) => {
      const s = 52;
      let out = "";
      for (let row = 0; row < 11; row++)
        for (let col = -1; col < 14; col++) {
          if (r() < 0.32) continue;
          const x = col * s * 1.732 + (row % 2 ? s * 0.866 : 0);
          const y = row * s * 1.5 - 20 - Math.floor(r() * 3) * 14;
          const [w, h] = [s * 0.866, s / 2];
          const face = (d: string, f: string, o: number) =>
            `<path d="${d}" fill="${f}" fill-opacity="${o}" stroke="${p.a}" stroke-width="1.2" stroke-opacity=".55"/>`;
          const hot = r() < 0.14 ? p.b : p.a;
          out += `<path d="M${n(x)} ${n(y - s)}l${n(w)} ${h}v${s}l${n(-w)} ${h}l${n(-w)} ${-h}v${-s}z" fill="${p.bg[0]}"/>${face(`M${n(x)} ${n(y - s)}l${n(w)} ${h}l${n(-w)} ${h}l${n(-w)} ${-h}z`, hot, 0.42)}${face(`M${n(x - w)} ${n(y - h)}l${n(w)} ${h}v${s}l${n(-w)} ${-h}z`, hot, 0.2)}${face(`M${n(x + w)} ${n(y - h)}l${n(-w)} ${h}v${s}l${n(w)} ${-h}z`, hot, 0.08)}`;
        }
      return out;
    },
  },
  {
    id: "shards",
    name: "Low poly",
    find: "triangles crystal abstract",
    draw: (p, r) => {
      const cols = 11;
      const rows = 7;
      const at = range(rows).map((j) =>
        range(cols).map(
          (k) =>
            [
              (k / (cols - 1)) * W + (k % (cols - 1) ? (r() - 0.5) * 70 : 0),
              (j / (rows - 1)) * H + (j % (rows - 1) ? (r() - 0.5) * 60 : 0),
            ] as [number, number]
        )
      );
      let out = "";
      for (let j = 0; j < rows - 1; j++)
        for (let k = 0; k < cols - 1; k++) {
          const [q, s, t, u] = [at[j]?.[k], at[j]?.[k + 1], at[j + 1]?.[k], at[j + 1]?.[k + 1]];
          if (!q || !s || !t || !u) continue;
          for (const tri of [
            [q, s, t],
            [s, u, t],
          ] as [number, number][][]) {
            const v = r();
            out += `<path d="M${poly(tri)}Z" fill="${v < 0.14 ? p.b : v < 0.2 ? p.c : p.a}" fill-opacity="${n(0.03 + v * 0.22)}" stroke="${p.a}" stroke-width=".8" stroke-opacity=".28"/>`;
          }
        }
      return out;
    },
  },
  {
    id: "halftone",
    name: "Halftone",
    find: "dots print comic art",
    draw: (p) => {
      let out = "";
      for (let y = 0; y <= H; y += 24)
        for (let x = (y / 24) % 2 ? 12 : 0; x <= W; x += 24) {
          const t = (x / W) * 0.55 + (y / H) * 0.6;
          const size = Math.max(0, t - 0.12) * 12;
          if (size > 0.6)
            out += `<circle cx="${x}" cy="${y}" r="${n(size)}" fill="${t > 0.75 ? p.b : p.a}" opacity=".5"/>`;
        }
      return out;
    },
  },
  {
    id: "rays",
    name: "Sunburst",
    find: "rays announcement launch celebrate",
    draw: (p, r) => {
      const off = r() * 0.3;
      return range(18)
        .map((k) => {
          const t = off + (k / 18) * Math.PI * 2;
          const u = t + Math.PI / 18;
          return `<path d="M600 315L${n(600 + Math.cos(t) * 900)} ${n(315 + Math.sin(t) * 900)}L${n(600 + Math.cos(u) * 900)} ${n(315 + Math.sin(u) * 900)}Z" fill="${k % 2 ? p.a : p.b}" opacity=".2"/>`;
        })
        .join("")
        .concat(
          `<circle cx="600" cy="315" r="230" fill="${p.bg[0]}" opacity=".55" filter="url(#wide)"/>`
        );
    },
  },
  {
    id: "clouds",
    name: "Pixel clouds",
    find: "sky weather hosting cloud",
    draw: (p, r) =>
      stars(r, p, 60) +
      range(9)
        .map((k) => {
          const u = 10 + Math.floor(r() * 9);
          const x = r() * (W + 100) - 100;
          const y = 40 + (k / 9) * 520 + r() * 30;
          const col = k % 3 ? p.a : p.b;
          const bars: [number, number, number][] = [
            [4, 0, 4],
            [2, 1, 9],
            [0, 2, 14],
            [1, 3, 12],
          ];
          return `<g opacity="${n(0.25 + r() * 0.35)}">${bars
            .map(
              ([bx, by, bw]) =>
                `<rect x="${n(x + bx * u)}" y="${n(y + by * u)}" width="${bw * u}" height="${u + 0.5}" fill="${by === 3 ? p.ink : col}" fill-opacity="${by === 3 ? 0.55 : 0.9}"/>`
            )
            .join("")}</g>`;
        })
        .join(""),
  },
  {
    id: "glitch",
    name: "Glitch",
    find: "error broken incident tv static",
    draw: (p, r) =>
      range(90)
        .map(() => {
          const h = r() < 0.8 ? 2 + r() * 5 : 10 + r() * 26;
          return `<rect x="${n(r() * W - 100)}" y="${n(r() * H)}" width="${n(40 + r() * r() * 620)}" height="${n(h)}" fill="${[p.a, p.b, p.b, p.c, p.ink][Math.floor(r() * 5)]}" opacity="${n(0.08 + r() * 0.42)}"/>`;
        })
        .join(""),
  },
  {
    id: "glow",
    name: "Just the glow",
    find: "plain simple minimal gradient",
    draw: () => "",
  },
];

export const sceneOf = (id: string) => SCENES.find((s) => s.id === id);
export const paletteOf = (id: string) => PALETTES.find((p) => p.id === id);
