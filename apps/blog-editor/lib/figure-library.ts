import {
  type Block,
  type Figure,
  type Kind,
  readBlock,
  readFigure,
  WIDTH,
} from "@portfolio/blog/figure";

/** What can be dragged onto a figure, and ready-made figures to start from. */

export type Tile = { name: string; hint: string; make: Record<string, unknown> & { kind: Kind } };
export type TileGroup = { name: string; tiles: Tile[] };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
const series = (...s: [string, number[]][]) => s.map(([name, values]) => ({ name, values }));

export const LIBRARY: TileGroup[] = [
  {
    name: "Charts",
    tiles: [
      {
        name: "Bar",
        hint: "Compare amounts",
        make: {
          kind: "bar",
          w: 400,
          h: 240,
          dur: 1.2,
          labels: MONTHS.slice(0, 5),
          series: series(["Visits", [12, 19, 15, 27, 34]]),
        },
      },
      {
        name: "Grouped bar",
        hint: "Compare two or more series",
        make: {
          kind: "bar",
          w: 420,
          h: 250,
          dur: 1.4,
          labels: ["Q1", "Q2", "Q3", "Q4"],
          series: series(["Before", [42, 38, 51, 47]], ["After", [28, 21, 25, 19]]),
        },
      },
      {
        name: "Horizontal bar",
        hint: "Good for long names",
        make: {
          kind: "bar",
          horizontal: true,
          w: 420,
          h: 220,
          dur: 1.2,
          unit: "ms",
          labels: ["PostgreSQL", "Redis", "Edge cache", "In memory"],
          series: series(["Latency", [48, 12, 6, 1]]),
        },
      },
      {
        name: "Stacked bar",
        hint: "Parts of a total, over time",
        make: {
          kind: "bar",
          stacked: true,
          w: 420,
          h: 250,
          dur: 1.4,
          labels: MONTHS.slice(0, 5),
          series: series(
            ["iOS", [12, 15, 18, 22, 26]],
            ["Android", [8, 9, 13, 15, 19]],
            ["Web", [5, 7, 6, 9, 11]]
          ),
        },
      },
      {
        name: "Line",
        hint: "Change over time",
        make: {
          kind: "line",
          w: 420,
          h: 240,
          dur: 1.6,
          labels: MONTHS,
          series: series(["2025", [20, 24, 23, 31, 38, 44]], ["2026", [31, 30, 42, 51, 66, 82]]),
        },
      },
      {
        name: "Area",
        hint: "Volume over time",
        make: {
          kind: "area",
          w: 420,
          h: 220,
          dur: 1.6,
          labels: MONTHS,
          series: series(["Users", [120, 180, 170, 260, 340, 460]]),
        },
      },
      {
        name: "Donut",
        hint: "Shares of a whole",
        make: {
          kind: "donut",
          w: 400,
          h: 200,
          dur: 1.4,
          labels: ["Direct", "Search", "Social"],
          series: series(["Traffic", [46, 34, 20]]),
        },
      },
      {
        name: "Progress",
        hint: "How far along things are",
        make: {
          kind: "progress",
          w: 360,
          h: 150,
          dur: 1.2,
          unit: "%",
          labels: ["Design", "Build", "Test"],
          series: series(["Done", [100, 72, 35]]),
        },
      },
      {
        name: "Big number",
        hint: "One headline figure",
        make: { kind: "stat", w: 170, h: 110, in: "pop", value: "3.2×", label: "faster builds" },
      },
    ],
  },
  {
    name: "Diagram",
    tiles: [
      {
        name: "Box",
        hint: "A step or a service",
        make: { kind: "box", w: 150, h: 72, in: "pop", label: "Service" },
      },
      {
        name: "Pill",
        hint: "Start or end",
        make: { kind: "pill", w: 140, h: 48, in: "pop", color: "green", label: "Start" },
      },
      {
        name: "Decision",
        hint: "A yes/no branch",
        make: { kind: "diamond", w: 150, h: 110, in: "pop", color: "amber", label: "Cached?" },
      },
      {
        name: "Circle",
        hint: "An event or actor",
        make: { kind: "circle", w: 100, h: 100, in: "pop", color: "violet", label: "User" },
      },
      {
        name: "Database",
        hint: "Somewhere data lives",
        make: { kind: "cylinder", w: 130, h: 96, in: "pop", color: "amber", label: "Postgres" },
      },
      {
        name: "Cloud",
        hint: "The internet, a provider",
        make: { kind: "cloud", w: 170, h: 100, in: "pop", color: "violet", label: "CDN" },
      },
      {
        name: "Arrow",
        hint: "Or drag from a block’s ● to another",
        make: { kind: "arrow", dur: 0.6 },
      },
      {
        name: "Flowing arrow",
        hint: "Dots travel along it",
        make: { kind: "arrow", dur: 0.6, flow: true, color: "pink" },
      },
    ],
  },
  {
    name: "Illustration",
    tiles: [
      {
        name: "Heading",
        hint: "Big display text",
        make: {
          kind: "text",
          w: 300,
          h: 44,
          size: 34,
          font: "display",
          color: "ink",
          text: "A heading",
        },
      },
      {
        name: "Text",
        hint: "A note or a label",
        make: {
          kind: "text",
          w: 220,
          h: 48,
          size: 16,
          color: "ink",
          text: "Some words to explain it.",
        },
      },
      {
        name: "Emoji",
        hint: "Any emoji, any size",
        make: { kind: "icon", w: 72, h: 72, in: "pop", loop: "float", icon: "🚀" },
      },
      {
        name: "Terminal",
        hint: "Types itself out",
        make: {
          kind: "terminal",
          w: 340,
          h: 150,
          dur: 2.4,
          color: "cyan",
          title: "zsh",
          text: "$ yarn build\nCompiled successfully in 6.2s\n$ git push",
        },
      },
      {
        name: "Browser",
        hint: "A page mock-up",
        make: {
          kind: "browser",
          w: 320,
          h: 180,
          in: "rise",
          color: "cyan",
          title: "adammyoung.com",
          text: "Hello, world.",
        },
      },
      {
        name: "Image",
        hint: "Or drop a file on the canvas",
        make: { kind: "image", w: 240, h: 160, in: "fade", color: "dim" },
      },
    ],
  },
];

export const freshId = (blocks: Block[], kind: string) => {
  const used = new Set(blocks.map((b) => b.id));
  let n = 1;
  while (used.has(`${kind}-${n}`)) n++;
  return `${kind}-${n}`;
};

/** A new block from a tile, centred on a point and kept on the canvas. */
export function place(tile: Tile["make"], at: { x: number; y: number }, f: Figure): Block {
  const id = freshId(f.blocks, tile.kind);
  if (tile.kind === "arrow") {
    const y = Math.round(at.y / 10) * 10;
    const x = Math.round(at.x / 10) * 10;
    return readBlock({ ...tile, id, from: { x: x - 80, y }, to: { x: x + 80, y } }, id) as Block;
  }
  const b = readBlock({ ...tile, id }, id) as Block;
  const snap = (v: number, max: number) => Math.floor(Math.max(0, Math.min(v, max)) / 10) * 10;
  return {
    ...b,
    x: snap(at.x - b.w / 2, WIDTH - b.w),
    y: snap(at.y - b.h / 2, Math.max(0, f.height - b.h)),
  };
}

const fig = (f: Record<string, unknown>) => readFigure(f) as Figure;
export const EMPTY = fig({ height: 320, blocks: [] });

export const TEMPLATES: { name: string; hint: string; figure: Figure }[] = [
  {
    name: "Architecture",
    hint: "Services with traffic flowing between them",
    figure: fig({
      height: 340,
      background: "grid",
      caption: "How a request reaches the database.",
      blocks: [
        {
          kind: "circle",
          id: "user",
          x: 30,
          y: 115,
          w: 100,
          h: 100,
          color: "violet",
          in: "pop",
          icon: "🧑‍💻",
          label: "User",
        },
        {
          kind: "box",
          id: "app",
          x: 220,
          y: 125,
          w: 150,
          h: 80,
          color: "cyan",
          in: "pop",
          delay: 0.6,
          label: "Next.js",
          sub: "Server Components",
        },
        {
          kind: "cylinder",
          id: "cache",
          x: 470,
          y: 30,
          w: 130,
          h: 96,
          color: "pink",
          in: "pop",
          delay: 1.2,
          label: "Redis",
        },
        {
          kind: "cylinder",
          id: "db",
          x: 470,
          y: 210,
          w: 130,
          h: 96,
          color: "amber",
          in: "pop",
          delay: 1.5,
          label: "Postgres",
        },
        {
          kind: "arrow",
          id: "a1",
          from: "user",
          to: "app",
          color: "violet",
          delay: 0.3,
          flow: true,
        },
        {
          kind: "arrow",
          id: "a2",
          from: "app",
          to: "cache",
          color: "pink",
          route: "curve",
          delay: 0.9,
          flow: true,
          label: "hit",
        },
        {
          kind: "arrow",
          id: "a3",
          from: "app",
          to: "db",
          color: "amber",
          route: "curve",
          delay: 1.2,
          dashed: true,
          label: "miss",
        },
      ],
    }),
  },
  {
    name: "Flowchart",
    hint: "Steps and a decision",
    figure: fig({
      height: 420,
      blocks: [
        {
          kind: "pill",
          id: "start",
          x: 250,
          y: 20,
          w: 140,
          h: 46,
          color: "green",
          in: "drop",
          label: "Request",
        },
        {
          kind: "diamond",
          id: "check",
          x: 235,
          y: 130,
          w: 170,
          h: 120,
          color: "amber",
          in: "pop",
          delay: 0.6,
          label: "Cached?",
        },
        {
          kind: "box",
          id: "yes",
          x: 40,
          y: 320,
          w: 170,
          h: 70,
          color: "cyan",
          in: "rise",
          delay: 1.4,
          label: "Return it",
        },
        {
          kind: "box",
          id: "no",
          x: 430,
          y: 320,
          w: 170,
          h: 70,
          color: "pink",
          in: "rise",
          delay: 1.4,
          label: "Query, then store",
        },
        { kind: "arrow", id: "a1", from: "start", to: "check", color: "dim", delay: 0.4, dur: 0.4 },
        {
          kind: "arrow",
          id: "a2",
          from: "check",
          to: "yes",
          color: "cyan",
          route: "elbow",
          delay: 1,
          dur: 0.6,
          label: "yes",
        },
        {
          kind: "arrow",
          id: "a3",
          from: "check",
          to: "no",
          color: "pink",
          route: "elbow",
          delay: 1,
          dur: 0.6,
          label: "no",
        },
      ],
    }),
  },
  {
    name: "Before and after",
    hint: "A chart with the headline beside it",
    figure: fig({
      height: 300,
      caption: "Made-up numbers: replace them with yours.",
      blocks: [
        {
          kind: "bar",
          id: "chart",
          x: 24,
          y: 24,
          w: 410,
          h: 252,
          dur: 1.4,
          title: "Page load",
          unit: "ms",
          labels: ["Home", "Search", "Route"],
          series: series(["Before", [820, 1240, 960]], ["After", [310, 420, 280]]),
        },
        {
          kind: "stat",
          id: "stat",
          x: 460,
          y: 80,
          w: 156,
          h: 120,
          color: "amber",
          in: "pop",
          delay: 1.4,
          value: "3×",
          label: "faster on average",
        },
      ],
    }),
  },
  {
    name: "Trend",
    hint: "One line with its story",
    figure: fig({
      height: 320,
      caption: "Made-up numbers: replace them with yours.",
      blocks: [
        {
          kind: "area",
          id: "chart",
          x: 24,
          y: 24,
          w: 592,
          h: 272,
          dur: 2,
          title: "Weekly active users",
          labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"],
          series: series(["Users", [240, 310, 300, 420, 560, 540, 710, 890]]),
        },
      ],
    }),
  },
  {
    name: "Key numbers",
    hint: "Three figures in a row",
    figure: fig({
      height: 170,
      blocks: [
        {
          kind: "stat",
          id: "s1",
          x: 20,
          y: 30,
          w: 190,
          h: 110,
          color: "cyan",
          in: "pop",
          value: "12k",
          label: "hills mapped",
        },
        {
          kind: "stat",
          id: "s2",
          x: 225,
          y: 30,
          w: 190,
          h: 110,
          color: "pink",
          in: "pop",
          delay: 0.3,
          value: "99.9%",
          label: "uptime",
        },
        {
          kind: "stat",
          id: "s3",
          x: 430,
          y: 30,
          w: 190,
          h: 110,
          color: "amber",
          in: "pop",
          delay: 0.6,
          value: "40ms",
          label: "median response",
        },
      ],
    }),
  },
  {
    name: "Terminal to page",
    hint: "Run a command, see the result",
    figure: fig({
      height: 270,
      background: "grid",
      blocks: [
        {
          kind: "terminal",
          id: "term",
          x: 20,
          y: 45,
          w: 270,
          h: 180,
          color: "green",
          dur: 2.4,
          title: "zsh",
          text: "$ yarn build\nCompiled in 6.2s\n$ git push\nDeployed to production",
        },
        {
          kind: "browser",
          id: "page",
          x: 375,
          y: 45,
          w: 245,
          h: 180,
          color: "cyan",
          in: "right",
          delay: 3,
          title: "example.com",
          text: "It’s live.",
        },
        {
          kind: "icon",
          id: "icon",
          x: 470,
          y: 130,
          w: 60,
          h: 60,
          in: "pop",
          delay: 3.4,
          loop: "float",
          icon: "🚀",
        },
        {
          kind: "arrow",
          id: "a1",
          from: "term",
          to: "page",
          color: "pink",
          delay: 2.4,
          flow: true,
        },
      ],
    }),
  },
];
