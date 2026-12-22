import { type Cover, DEFAULT_COVER, FRAMES, LAYOUTS, readCover, STYLES } from "./cover.ts";
import { ICON_GROUPS } from "./cover-icons.ts";
import { PALETTES, random, SCENES } from "./cover-scenes.ts";

/** Ready-made covers by topic. `about` is matched against a post's title, tags
 *  and description, so the likeliest ones are offered first. */
export type Preset = { name: string; about: string; cover: Cover };
const make = (
  name: string,
  about: string,
  scene: string,
  palette: string,
  icons: string,
  layout: Cover["layout"],
  rest: Partial<Cover> = {}
): Preset => ({
  name,
  about,
  cover: readCover({
    ...DEFAULT_COVER,
    scene,
    palette,
    icons: icons.split(" "),
    layout,
    ...rest,
  }),
});

export const PRESETS: Preset[] = [
  make(
    "Hosting costs",
    "hosting bill cost cheap pricing vercel billing budget",
    "chart",
    "synthwave",
    "receipt cloud coins",
    "cards",
    { style: "neon" }
  ),
  make(
    "Migration",
    "migration moving move migrate switch host fly vercel",
    "clouds",
    "violet",
    "cloud truck server",
    "flow",
    { style: "tile" }
  ),
  make(
    "Infrastructure",
    "infrastructure architecture hosting servers cloud cloudflare docker",
    "blueprint",
    "cyan",
    "globe server database",
    "flow",
    { style: "tile" }
  ),
  make(
    "Need for speed",
    "performance speed fast slow latency vitals optimise",
    "grid",
    "synthwave",
    "gauge",
    "solo",
    { style: "echo" }
  ),
  make(
    "Shipping it",
    "launch release ship deploy announcement new",
    "stars",
    "magenta",
    "rocket",
    "solo",
    { style: "echo", seed: 11 }
  ),
  make(
    "Outage",
    "incident outage postmortem broke broken failure down",
    "glitch",
    "ember",
    "fire server warning",
    "row",
    { style: "split" }
  ),
  make(
    "Bug hunt",
    "bug debugging fix error issue investigating",
    "code",
    "ember",
    "bug search",
    "row"
  ),
  make(
    "Databases",
    "database postgres sql schema migrations data redis",
    "cubes",
    "cyan",
    "database",
    "solo",
    { style: "tile" }
  ),
  make(
    "APIs",
    "api backend rest endpoint integration webhook python",
    "network",
    "violet",
    "webhook gateway server",
    "flow",
    { style: "tile" }
  ),
  make(
    "Security",
    "security auth authentication login privacy password compliance",
    "hexagons",
    "cyan",
    "shield key lock",
    "orbit",
    { style: "badge" }
  ),
  make(
    "AI and agents",
    "ai agent claude llm machine learning model mcp prompt",
    "network",
    "magenta",
    "robot sparkles brain chat",
    "orbit"
  ),
  make(
    "Crawlers and bots",
    "bot crawler scraper traffic seo robots",
    "rain",
    "phosphor",
    "robot",
    "pattern",
    { size: 0.9 }
  ),
  make(
    "Front end",
    "frontend react next css web interface component ui",
    "windows",
    "synthwave",
    "browser cursor",
    "window"
  ),
  make(
    "Terminal life",
    "terminal cli linux shell command developer tools dotfiles",
    "rain",
    "phosphor",
    "terminal",
    "window",
    { frame: "tube" }
  ),
  make(
    "Mobile app",
    "mobile app ios android flutter phone release store",
    "orbits",
    "violet",
    "mobile bell wifi",
    "orbit",
    { style: "tile" }
  ),
  make(
    "Testing",
    "testing tests ci quality coverage pipeline",
    "hexagons",
    "forest",
    "flask checklist",
    "row",
    { style: "badge" }
  ),
  make(
    "Open source",
    "git open source github repository contributing",
    "contours",
    "violet",
    "branch",
    "solo"
  ),
  make(
    "Data and charts",
    "analytics metrics data dashboard statistics posthog",
    "chart",
    "ice",
    "chart pie table",
    "cards"
  ),
  make(
    "Homelab",
    "homelab self-hosting nas network media server docker",
    "circuit",
    "forest",
    "home drive router server",
    "orbit",
    { style: "tile" }
  ),
  make("Hardware", "hardware pc build cpu keyboard computer", "circuit", "amber", "chip", "solo", {
    style: "tile",
    frame: "corners",
  }),
  make(
    "Into the hills",
    "hiking hill hills walk walking trailwise mountains outdoors summit",
    "peaks",
    "heather",
    "mountain flag",
    "row",
    { size: 0.9 }
  ),
  make(
    "Maps",
    "map maps mapping tiles gis elevation geo route gpx",
    "contours",
    "forest",
    "map pin route",
    "row"
  ),
  make(
    "Camping out",
    "camping gear kit backpack wild tent packing",
    "pines",
    "forest",
    "tent moon",
    "row",
    { size: 0.9 }
  ),
  make(
    "Guitar night",
    "guitar music song playing band gig",
    "equaliser",
    "sunset",
    "guitar",
    "solo",
    { style: "echo" }
  ),
  make(
    "Mixtape",
    "music playlist retro jukebox audio podcast",
    "waves",
    "candy",
    "cassette note headphones",
    "row",
    { style: "tile" }
  ),
  make(
    "Art and design",
    "art design illustration colour theme creative prints",
    "halftone",
    "candy",
    "palette brush frame",
    "cards"
  ),
  make(
    "Online shop",
    "shop ecommerce store payments stripe square checkout selling",
    "skyline",
    "sunset",
    "shop tag payment",
    "row",
    { style: "badge" }
  ),
  make(
    "Health tracker",
    "health chronic illness symptoms tracker wellbeing chronicle",
    "waves",
    "cyan",
    "pulse clipboard heart",
    "orbit"
  ),
  make(
    "Accessibility",
    "accessibility a11y inclusive screen reader wcag",
    "rays",
    "ice",
    "access",
    "solo",
    { style: "badge" }
  ),
  make(
    "Lessons learned",
    "learned learning lessons taught lesson mistakes retrospective",
    "horizon",
    "synthwave",
    "bulb",
    "solo",
    { style: "neon", size: 0.85 }
  ),
  make(
    "How to",
    "guide tutorial how to beginners explained docs",
    "blueprint",
    "ice",
    "book cap bulb",
    "row",
    { style: "tile" }
  ),
  make(
    "Side project",
    "side-project project idea building maker indie",
    "skyline",
    "synthwave",
    "coffee laptop bulb",
    "cards"
  ),
  make(
    "Year in review",
    "year review retrospective recap annual 2026 2027",
    "rays",
    "sunset",
    "calendar trophy star",
    "orbit",
    { style: "badge" }
  ),
  make(
    "Growing up",
    "growth users scale marketing launch audience",
    "chart",
    "forest",
    "trend users",
    "row"
  ),
  make(
    "Retro games",
    "game games retro arcade 90s nostalgia",
    "grid",
    "candy",
    "ghost gamepad",
    "pattern"
  ),
  make(
    "This versus that",
    "compare comparison versus vs choosing alternatives trade-off",
    "shards",
    "synthwave",
    "scales",
    "solo",
    { style: "split" }
  ),
  make(
    "Opinion",
    "opinion thoughts rant why people think",
    "halftone",
    "magenta",
    "chat megaphone",
    "row",
    { style: "badge" }
  ),
  make("Words only", "note short plain", "glow", "synthwave", "", "none", { frame: "line" }),
];

const STOP = new Set(["the", "and", "for", "with", "what", "how", "from", "that", "this", "side"]);

/** Presets with the likeliest for this post first; the rest keep their order. */
export function suggest(post: { title: string; tags: string; description: string }) {
  const seen = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .split(/[^a-z0-9-]+/)
        .filter((w) => w.length > 1 && !STOP.has(w))
    );
  const [title, tags, about] = [seen(post.title), seen(post.tags), seen(post.description)];
  const scored = PRESETS.map((p, k) => ({
    p,
    k,
    score: p.about
      .split(" ")
      .reduce(
        (s, w) => s + (title.has(w) ? 3 : 0) + (tags.has(w) ? 3 : 0) + (about.has(w) ? 1 : 0),
        0
      ),
  }));
  const best = scored.filter((x) => x.score > 0).sort((q, r) => r.score - q.score || q.k - r.k);
  return { best: best.slice(0, 6).map((x) => x.p), all: PRESETS };
}

/** A surprise that still hangs together: related icons, and any words kept. */
export function surprise(keep: Cover, seed: number): Cover {
  const r = random(seed);
  const pick = <T>(list: readonly T[]) => list[Math.floor(r() * list.length)] as T;
  const layout = pick(LAYOUTS.filter((l) => l.max));
  const group = pick(ICON_GROUPS).icons;
  const count = layout.max === 1 ? 1 : 2 + Math.floor(r() * Math.min(2, layout.max - 1));
  const icons = [...group].sort(() => r() - 0.5).slice(0, count);
  return readCover({
    ...keep,
    scene: pick(SCENES).id,
    palette: pick(PALETTES).id,
    icons: icons.map((i) => i.id),
    layout: layout.id,
    style: pick(STYLES).id,
    frame: r() < 0.65 ? "none" : pick(FRAMES).id,
    size: 1,
    seed: Math.floor(r() * 1e6),
  });
}
