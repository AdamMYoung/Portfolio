/** Line icons for infrastructure diagrams, drawn on a 24 × 24 grid as one path
 *  each and stroked in the block's colour. Generic on purpose: no vendor logos.
 *  Order here is the order they are offered in. */
const ring = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const dot = (x: number, y: number) => `M${x} ${y}h.01`;

export const GLYPHS = {
  server: `M4 4h16v7H4zM4 13h16v7H4z${dot(7.5, 7.5)}${dot(7.5, 16.5)}M12 7.5h5M12 16.5h5`,
  container: "M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9",
  cluster: `M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z${ring(12, 12, 3)}M12 2.5V9M3.8 16.75l5.6-3.25M20.2 16.75l-5.6-3.25`,
  function: "M7 4h2.5L17 20M11.5 9.5L7 20",
  worker: `${ring(12, 12, 4)}M12 2.5V6M12 18v3.5M2.5 12H6M18 12h3.5M5.3 5.3l2.4 2.4M16.3 16.3l2.4 2.4M18.7 5.3l-2.4 2.4M7.7 16.3l-2.4 2.4`,
  clock: `${ring(12, 12, 9)}M12 6.5V12l3.5 2`,
  database: "M5 6c0-4 14-4 14 0v12c0 4-14 4-14 0zM5 6c0 4 14 4 14 0M5 12c0 4 14 4 14 0",
  cache: "M4 4h16v16H4zM13 6.5L8.5 13h7L11 17.5",
  storage: "M4 6l2 13c0 2.5 12 2.5 12 0l2-13M4 6c0 3.5 16 3.5 16 0M4 6c0-3.5 16-3.5 16 0",
  queue: "M2.5 7h5v10h-5zM9.5 7h5v10h-5zM16.5 7h5v10h-5z",
  stream:
    "M3 7c3-3.5 6 3.5 9 0s6 3.5 9 0M3 12c3-3.5 6 3.5 9 0s6 3.5 9 0M3 17c3-3.5 6 3.5 9 0s6 3.5 9 0",
  search: `${ring(10.5, 10.5, 6.5)}M15.5 15.5L21 21`,
  balancer: `${ring(12, 4.5, 2)}M12 6.5V17M12 9.5L5 13v4M12 9.5l7 3.5v4${ring(5, 19, 2)}${ring(12, 19, 2)}${ring(19, 19, 2)}`,
  gateway: "M8 4H4v16h4M16 4h4v16h-4M7.5 12h9M13 8.5l3.5 3.5-3.5 3.5",
  globe: `${ring(12, 12, 9)}M3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18`,
  shield: "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5",
  lock: `M5 11h14v10H5zM8 11V7.5a4 4 0 0 1 8 0V11${dot(12, 16)}`,
  key: `${ring(8, 16, 4.5)}M11.2 12.8L20 4M16 8l3 3`,
  webhook: "M9 3v5M15 3v5M6 8h12v3.5c0 3.5-3 5.5-6 5.5s-6-2-6-5.5zM12 17v4",
  user: `${ring(12, 8, 4)}M4 21c0-9 16-9 16 0`,
  users: `${ring(9, 8.5, 3.5)}M2.5 20c0-8 13-8 13 0M15 5.3a3.5 3.5 0 0 1 0 6.4M17 13.8c3 .5 4.5 2.7 4.5 6.2`,
  browser: `M3 4h18v16H3zM3 9h18${dot(6, 6.5)}${dot(9, 6.5)}`,
  mobile: "M7 2.5h10v19H7zM11 18.5h2",
  mail: "M3 5h18v14H3zM3 6l9 7 9-7",
  bell: "M6 17V11a6 6 0 0 1 12 0v6l2 1.5H4zM10 21h4",
  payment: "M3 5h18v14H3zM3 10h18M6.5 15h4",
  chart: "M4 4v16h16M7.5 15l4-5 3 3 5-7",
  logs: "M6 3h8.5L19 7.5V21H6zM14 3v5h5M9 12h7M9 16h7",
  chip: "M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4",
  branch: `${ring(6, 5.5, 2.5)}${ring(6, 18.5, 2.5)}${ring(18, 7.5, 2.5)}M6 8v8M18 10c0 4.5-12 2-12 6`,
  cloud: "M7 19h10.5a4.5 4.5 0 0 0 .3-9A6 6 0 0 0 6.3 9.3 4.9 4.9 0 0 0 7 19z",
  building: "M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3",
  pin: `M12 21.5c-5-6-7-8.8-7-12a7 7 0 0 1 14 0c0 3.2-2 6-7 12z${ring(12, 9.5, 2.5)}`,
} as const;

export type Glyph = keyof typeof GLYPHS;
export const GLYPH_NAMES = Object.keys(GLYPHS) as Glyph[];
