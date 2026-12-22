import { GLYPHS } from "@portfolio/blog/figure-glyphs";

/** Icons for covers, drawn like the figures' own: one path each on a 24 × 24
 *  grid, stroked. Generic on purpose: no logos. To add one, give it a line in
 *  the group it belongs to; `find` is what else it answers to in the search. */
const ring = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

export type CoverIcon = { id: string; name: string; find: string; d: string };
const i = (id: string, name: string, find: string, d: string): CoverIcon => ({ id, name, find, d });

export const ICON_GROUPS: { name: string; icons: CoverIcon[] }[] = [
  {
    name: "Code and web",
    icons: [
      i("browser", "Browser", "web site page frontend", GLYPHS.browser),
      i(
        "terminal",
        "Terminal",
        "shell cli command console",
        "M3 4h18v16H3zM7 9l3 3-3 3M12.5 15.5H17"
      ),
      i(
        "code",
        "Code",
        "html tags programming typescript javascript",
        "M8.5 7l-5 5 5 5M15.5 7l5 5-5 5M13.5 5l-3 14"
      ),
      i("function", "Function", "lambda serverless", GLYPHS.function),
      i("branch", "Branch", "git merge version pull request", GLYPHS.branch),
      i(
        "bug",
        "Bug",
        "error debug fix issue",
        "M8 9a4 4 0 0 1 8 0M7 11.5C7 9.5 8 9 9 9h6c1 0 2 .5 2 2.5V15a5 5 0 0 1-10 0zM12 9v11M3.5 7.5l3.5 3M20.5 7.5L17 10.5M3 14h4M17 14h4M4 20l3.5-3M20 20l-3.5-3"
      ),
      i(
        "puzzle",
        "Puzzle piece",
        "plugin extension integration component",
        "M4 8h4.5a2.2 2.2 0 1 1 4.2 0H17v4.5a2.2 2.2 0 1 1 0 4.2V21H4z"
      ),
      i("package", "Package", "npm container docker library box", GLYPHS.container),
      i(
        "layers",
        "Layers",
        "stack architecture design system",
        "M12 3l9 5-9 5-9-5zM3 12.5l9 5 9-5M3 16.5l9 5 9-5"
      ),
      i(
        "flask",
        "Flask",
        "test testing experiment lab beta",
        "M9.5 3h5M10.5 3v6.5L4.8 19a1.5 1.5 0 0 0 1.3 2h11.8a1.5 1.5 0 0 0 1.3-2L13.5 9.5V3M7.5 15h9"
      ),
      i(
        "gear",
        "Gear",
        "settings config automation",
        `${ring(12, 12, 3)}${ring(12, 12, 6.5)}M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1`
      ),
      i(
        "wrench",
        "Wrench",
        "tool fix maintenance refactor",
        "M20 6.5L16.5 10l-2.5-.5-.5-2.5L17 3.5a5 5 0 0 0-6.5 6.3L4 16.3A2.6 2.6 0 0 0 7.7 20l6.5-6.5A5 5 0 0 0 20 6.5z"
      ),
      i("cursor", "Cursor", "pointer mouse click ux interaction", "M5 3.5l14.5 7.5-6.5 2-2.5 6.5z"),
      i(
        "keyboard",
        "Keyboard",
        "typing shortcuts input",
        "M2.5 6h19v12h-19zM6 10h.01M9 10h.01M12 10h.01M15 10h.01M18 10h.01M7 14h10"
      ),
      i(
        "access",
        "Accessibility",
        "a11y inclusive wcag person",
        `${ring(12, 12, 9.5)}M12 6.5h.01M6.5 9.8l5.5 1 5.5-1M12 10.8v3.7L9.5 19M12 14.5l2.5 4.5`
      ),
      i(
        "link",
        "Link",
        "url chain seo",
        "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"
      ),
    ],
  },
  {
    name: "Hosting and infrastructure",
    icons: [
      i("server", "Server", "host backend machine rack api", GLYPHS.server),
      i("cloud", "Cloud", "hosting vercel aws fly cloudflare", GLYPHS.cloud),
      i("cluster", "Cluster", "kubernetes orchestrator", GLYPHS.cluster),
      i("globe", "Globe", "cdn world internet dns region i18n language", GLYPHS.globe),
      i("balancer", "Load balancer", "traffic routing split", GLYPHS.balancer),
      i("gateway", "Gateway", "api proxy door", GLYPHS.gateway),
      i("webhook", "Plug", "webhook api integration connect", GLYPHS.webhook),
      i("queue", "Queue", "jobs messages worker", GLYPHS.queue),
      i("stream", "Stream", "events realtime kafka", GLYPHS.stream),
      i("clock", "Clock", "time cron schedule latency", GLYPHS.clock),
      i(
        "gauge",
        "Speed gauge",
        "performance fast slow vitals",
        "M4.5 18.5a9.5 9.5 0 1 1 15 0zM12 14.5l4-5M12 6v1.5M5.8 13H7.3M16.7 13h1.5"
      ),
      i(
        "rocket",
        "Rocket",
        "launch deploy ship release startup",
        `M12 2.5c4 3 5 7.5 4 13H8c-1-5.5 0-10 4-13zM8 11l-3.5 4v3.5L8 15.5M16 11l3.5 4v3.5L16 15.5M10.5 18.5l1.5 3 1.5-3${ring(12, 9, 1.7)}`
      ),
      i(
        "truck",
        "Moving truck",
        "migration move delivery",
        `M2 6h12v11.5H2zM14 10h4.5l3.5 3.5v4h-8${ring(6.5, 18, 2)}${ring(17.5, 18, 2)}`
      ),
      i("shield", "Shield", "security protection firewall", GLYPHS.shield),
      i("lock", "Lock", "auth private password encryption", GLYPHS.lock),
      i("key", "Key", "auth secret token access", GLYPHS.key),
      i(
        "warning",
        "Warning",
        "incident outage alert error",
        "M12 3.5l10 17H2zM12 10v5M12 17.8h.01"
      ),
      i(
        "fire",
        "Fire",
        "incident outage hot burn postmortem",
        "M12 2.5c1 4 6 6 6 11.5a6 6 0 0 1-12 0c0-2.5 1.5-4 2.5-5.5.5 1.5 1 2 2 2.5 0-3 0-5.5 1.5-8.5z"
      ),
      i(
        "bolt",
        "Lightning bolt",
        "fast power electricity speed edge",
        "M13.5 2.5L5 14h6l-1 7.5L19 10h-6z"
      ),
    ],
  },
  {
    name: "Data and AI",
    icons: [
      i("database", "Database", "postgres sql storage data", GLYPHS.database),
      i("cache", "Cache", "redis memory", GLYPHS.cache),
      i("storage", "Bucket", "object storage s3 r2 files", GLYPHS.storage),
      i("chart", "Chart", "analytics graph metrics stats", GLYPHS.chart),
      i(
        "pie",
        "Pie chart",
        "breakdown share analytics",
        "M11 4a8.5 8.5 0 1 0 9 9h-9zM14.5 3v6.5H21A7 7 0 0 0 14.5 3z"
      ),
      i("table", "Table", "spreadsheet rows grid", "M3 5h18v14H3zM3 10h18M3 14.5h18M9 5v14"),
      i("funnel", "Funnel", "filter conversion", "M3 4h18l-7 8.5V20l-4-2.5v-5z"),
      i("logs", "Document", "logs file report notes", GLYPHS.logs),
      i("search", "Search", "find seo magnifier investigate", GLYPHS.search),
      i(
        "target",
        "Target",
        "goal aim focus",
        `${ring(12, 12, 9)}${ring(12, 12, 5.5)}${ring(12, 12, 2)}`
      ),
      i("chip", "Chip", "cpu processor hardware", GLYPHS.chip),
      i(
        "brain",
        "Brain",
        "ai machine learning model think",
        "M12 5a3 3 0 0 0-5.5 1A3.5 3.5 0 0 0 4 11a3.5 3.5 0 0 0 1 5.5A3.5 3.5 0 0 0 12 18zM12 5a3 3 0 0 1 5.5 1A3.5 3.5 0 0 1 20 11a3.5 3.5 0 0 1-1 5.5A3.5 3.5 0 0 1 12 18zM8 10.5c1.5 0 2 1 2 2M16 10.5c-1.5 0-2 1-2 2"
      ),
      i(
        "robot",
        "Robot",
        "ai agent bot crawler scraper automation",
        `M5 8.5h14V20H5zM12 8.5V5M9 13h.01M15 13h.01M9 16.5h6M2.5 12v4M21.5 12v4${ring(12, 3.5, 1.5)}`
      ),
      i(
        "sparkles",
        "Sparkles",
        "ai magic new generate",
        "M11 4l1.8 5.2L18 11l-5.2 1.8L11 18l-1.8-5.2L4 11l5.2-1.8zM18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8zM18.5 3v3.5M16.75 4.75h3.5"
      ),
    ],
  },
  {
    name: "Devices and homelab",
    icons: [
      i("mobile", "Phone", "mobile app ios android flutter", GLYPHS.mobile),
      i("laptop", "Laptop", "computer mac work", "M5 5h14v10.5H5zM2 19h20M2 19l3-3.5M22 19l-3-3.5"),
      i("monitor", "Monitor", "desktop screen computer linux", "M3 4h18v12H3zM9 20.5h6M12 16v4.5"),
      i(
        "watch",
        "Watch",
        "wearable wear os garmin",
        `${ring(12, 12, 5.5)}M9 7.3L9.5 3h5l.5 4.3M9 16.7l.5 4.3h5l.5-4.3M12 9.5V12l1.5 1.2`
      ),
      i(
        "router",
        "Router",
        "network homelab wifi",
        "M3 14h18v6H3zM7 14V5M17 14V5M6.5 17h.01M10 17h.01M13.5 17H18"
      ),
      i(
        "wifi",
        "Wi-Fi",
        "wireless network signal offline",
        "M2.5 9.5a14 14 0 0 1 19 0M5.7 13a9.3 9.3 0 0 1 12.6 0M9 16.5a4.5 4.5 0 0 1 6 0M12 20h.01"
      ),
      i(
        "drive",
        "Hard drive",
        "nas disk storage backup homelab",
        "M3 13.5L6 5h12l3 8.5V19H3zM3 13.5h18M16.5 16.3h.01M13.5 16.3h.01"
      ),
      i("floppy", "Floppy disk", "save retro storage", "M4 4h13l3 3v13H4zM8 4v5h7V4M7 20v-7h10v7"),
      i(
        "tv",
        "Television",
        "media crt retro plex streaming",
        "M3 8h18v12H3zM8 3l4 5 4-5M6 11h7.5v6H6zM17 12h.01M17 15.5h.01"
      ),
      i(
        "gamepad",
        "Gamepad",
        "game controller play",
        "M7 7h10c3 0 4.5 3.5 4.5 7.5 0 4-3.5 4-5 1.5h-9c-1.5 2.5-5 2.5-5-1.5C2.5 10.5 4 7 7 7zM7.5 9.5v4M5.5 11.5h4M15 10.2h.01M17.5 12.7h.01"
      ),
      i(
        "ghost",
        "Ghost",
        "retro game arcade spooky legacy",
        "M5 21V10.5a7 7 0 0 1 14 0V21l-2.3-2-2.4 2-2.3-2-2.3 2-2.4-2zM9.5 11h.01M14.5 11h.01"
      ),
      i(
        "home",
        "House",
        "home smart homelab",
        "M3 11.5L12 4l9 7.5M5.5 9.5v11h13v-11M10 20.5V14h4v6.5"
      ),
    ],
  },
  {
    name: "Outdoors",
    icons: [
      i(
        "mountain",
        "Mountains",
        "hill summit hiking trailwise fell",
        "M2 20L9 7l4 7 2.5-4L22 20zM6.9 11L9 12.5 11 10.8"
      ),
      i("flag", "Summit flag", "goal finish milestone bagging", "M5 21.5V3M5 4h13l-3 4.5 3 4.5H5"),
      i(
        "compass",
        "Compass",
        "navigation direction explore",
        `${ring(12, 12, 9.2)}M15.8 8.2l-2.3 5.3-5.3 2.3 2.3-5.3z`
      ),
      i(
        "map",
        "Map",
        "tiles cartography geo gis",
        "M3 6l6-2.5L15 6l6-2.5V18l-6 2.5L9 18l-6 2.5zM9 3.5V18M15 6v14.5"
      ),
      i("pin", "Map pin", "location place gps", GLYPHS.pin),
      i(
        "route",
        "Route",
        "path trail journey gpx",
        `${ring(5.5, 18.5, 2.5)}${ring(18.5, 5.5, 2.5)}M8 18.5h8a3.25 3.25 0 0 0 0-6.5H8a3.25 3.25 0 0 1 0-6.5h8`
      ),
      i(
        "boot",
        "Walking boot",
        "hiking walk shoe gear",
        "M7 3h7v8c2 1.5 6.5 1.5 6.5 5.5V18H5c0-6 2-8 2-15zM5 18v3h15.5v-3M11 6.5h3M11 9.5h3"
      ),
      i(
        "backpack",
        "Backpack",
        "gear kit packing hiking",
        "M6 9a6 6 0 0 1 12 0v12H6zM9 4V2.5h6V4M9 21v-6.5h6V21M6 13H3.5v5H6M18 13h2.5v5H18M10 9h4"
      ),
      i(
        "tent",
        "Tent",
        "camping wild camp",
        "M12 4L2.5 20h19zM12 4l-1-1.5M12 4l1-1.5M12 11l-4 9M12 11l4 9"
      ),
      i(
        "tree",
        "Pine tree",
        "forest nature green",
        "M12 2.5L17 9h-2.5l4 5H15l4 4.5H5L9 14H5.5l4-5H7zM12 18.5v3"
      ),
      i(
        "sun",
        "Sun",
        "weather light summer day",
        `${ring(12, 12, 4.2)}M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8`
      ),
      i("moon", "Moon", "night dark mode", "M20 14.5A8.5 8.5 0 1 1 9.5 4 7 7 0 0 0 20 14.5z"),
      i(
        "rain",
        "Rain",
        "weather forecast cloud",
        "M7 15h10a4 4 0 0 0 .3-8A5.5 5.5 0 0 0 6.5 6.5 4.3 4.3 0 0 0 7 15zM8 18l-1 3M12.5 18l-1 3M17 18l-1 3"
      ),
      i(
        "snow",
        "Snowflake",
        "winter cold freeze",
        "M12 2.5v19M3.8 7.25l16.4 9.5M20.2 7.25l-16.4 9.5M9.5 4L12 6.5 14.5 4M9.5 20l2.5-2.5 2.5 2.5"
      ),
    ],
  },
  {
    name: "Creative and music",
    icons: [
      i(
        "palette",
        "Palette",
        "design colour art theme",
        "M12 3a9 9 0 1 0 0 18c2 0 2.3-1.5 1.5-2.7-.9-1.3 0-2.8 1.5-2.8h2.5c2 0 3.5-1.5 3.5-4C21 6.5 17 3 12 3zM7.5 12h.01M9 7.8h.01M14 7h.01M17.5 10.2h.01"
      ),
      i(
        "brush",
        "Paintbrush",
        "art illustration paint css style",
        "M7.5 13.5c-3 0-3.5 2-3.5 4 0 1.5-1 2.5-2 2.5 3.5 2 8.5 1 8.5-3.5 0-1.7-1.3-3-3-3zM8.5 13.6L18.5 3.5c1.5-1 3 .5 2 2L10.4 15.5"
      ),
      i(
        "pen",
        "Pencil",
        "write writing edit draw blog",
        "M4 20l1-4.5L16.5 4 20 7.5 8.5 19zM14 6.5l3.5 3.5"
      ),
      i(
        "frame",
        "Framed print",
        "art gallery picture prints shop",
        "M4 4h16v16H4zM7.5 7.5h9v9h-9zM7.5 15l3-3 2 2 1.5-1.5 2.5 2.5"
      ),
      i(
        "camera",
        "Camera",
        "photo photography image",
        `M3 7.5h4.5l1.5-3h6l1.5 3H21V20H3z${ring(12, 13.5, 3.8)}`
      ),
      i(
        "film",
        "Film",
        "video movie animation",
        "M3 4h18v16H3zM7.5 4v16M16.5 4v16M3 8h4.5M3 12h18M3 16h4.5M16.5 8H21M16.5 16H21"
      ),
      i(
        "guitar",
        "Guitar",
        "music instrument play",
        `M13.8 10.2L20 4M18.5 2.5l3 3M13 8.5c-1.5-1.5-4-1.5-5 .5-.7 1.5-1.5 2-3 2.2-3 .6-3.5 4.5-1 7.3s6.7 2.3 7.3-.7c.2-1.5.7-2.3 2.2-3 2-1 2-3.5.5-5z${ring(9, 15, 1.6)}`
      ),
      i(
        "note",
        "Music note",
        "song audio sound",
        `${ring(6.5, 17.5, 2.8)}${ring(17, 15.5, 2.8)}M9.3 17.5V6l10.5-2.5v12M9.3 9.5L19.8 7`
      ),
      i(
        "headphones",
        "Headphones",
        "audio listen podcast",
        "M4 15v-3a8 8 0 0 1 16 0v3M3 14h4v6.5H3zM17 14h4v6.5h-4z"
      ),
      i(
        "vinyl",
        "Record",
        "vinyl music jukebox",
        `${ring(12, 12, 9.2)}${ring(12, 12, 3)}M12 12h.01M6.3 12A5.7 5.7 0 0 1 12 6.3`
      ),
      i(
        "cassette",
        "Cassette",
        "tape retro mix music",
        `M2.5 5.5h19v13h-19zM7 18.5L8.5 15h7l1.5 3.5M9.5 10.5h5${ring(7.5, 10.5, 1.8)}${ring(16.5, 10.5, 1.8)}`
      ),
      i(
        "mic",
        "Microphone",
        "podcast voice talk record",
        "M12 2.5a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0v-6a3 3 0 0 0-3-3zM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3.5M8.5 21.5h7"
      ),
    ],
  },
  {
    name: "Money and growth",
    icons: [
      i(
        "receipt",
        "Bill",
        "receipt invoice cost hosting billing",
        "M5 3l2 1.5L9 3l2 1.5L13 3l2 1.5L17 3l2 1.5V21l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L7 21l-2-1.5zM9 9h6M9 13h6"
      ),
      i(
        "coins",
        "Coins",
        "money cost cheap savings budget",
        "M3 7c0-2.7 11-2.7 11 0S3 9.7 3 7zM3 7v5c0 2.7 11 2.7 11 0V7M10 14.5c0-2.7 11-2.7 11 0s-11 2.7-11 0zM10 14.5V19c0 2.7 11 2.7 11 0v-4.5"
      ),
      i(
        "pound",
        "Pound",
        "money price gbp cost",
        `${ring(12, 12, 9.5)}M15 8.8c-1-2.3-5-1.8-5 1.2 0 2 1 4-1 6.5h6.5M8.5 12.5H13`
      ),
      i("payment", "Card", "payment stripe checkout subscription", GLYPHS.payment),
      i("trend", "Trend up", "growth increase scale users", "M3 17l6-6 4 4 8-8.5M15.5 6.5H21V12"),
      i(
        "shop",
        "Shop",
        "store ecommerce selling",
        "M4 11.5v9h16v-9M3 9.5l2-6h14l2 6c0 3-4.5 3-4.5 0 0 3-4.5 3-4.5 0 0 3-4.5 3-4.5 0 0 3-4.5 3-4.5 0zM10 20.5V15h4v5.5"
      ),
      i(
        "tag",
        "Price tag",
        "label pricing release version",
        "M3 3h8.5L21 12.5 12.5 21 3 11.5zM7.5 7.5h.01"
      ),
      i(
        "trophy",
        "Trophy",
        "award achievement win milestone",
        "M7 3h10v7a5 5 0 0 1-10 0zM7 5H3.5c0 4 1.5 5.5 3.7 6M17 5h3.5c0 4-1.5 5.5-3.7 6M12 15v3.5M9 18.5h6V21H9z"
      ),
      i(
        "gift",
        "Gift",
        "present free birthday christmas",
        "M4 11h16v9.5H4zM3 7h18v4H3zM12 7v13.5M12 7C8 7 6.5 3 9 3s3 4 3 4 .5-4 3-4 1 4-3 4z"
      ),
      i(
        "scales",
        "Scales",
        "compare versus trade-off legal balance",
        "M12 3v18M7 21h10M4 6.5h16M5.5 6.5L2.5 14a3.2 3.2 0 0 0 6 0zM18.5 6.5l-3 7.5a3.2 3.2 0 0 0 6 0z"
      ),
    ],
  },
  {
    name: "People and writing",
    icons: [
      i("user", "Person", "user account profile me", GLYPHS.user),
      i("users", "People", "team community users social", GLYPHS.users),
      i(
        "chat",
        "Speech bubble",
        "chat message feedback comment",
        "M3 4.5h18v12H11L6 21v-4.5H3zM8 9h8M8 12.5h5"
      ),
      i("mail", "Email", "newsletter contact message", GLYPHS.mail),
      i("bell", "Bell", "notification alert push", GLYPHS.bell),
      i(
        "megaphone",
        "Megaphone",
        "announce news marketing launch",
        "M3 10v5h4l9 4.5v-14L7 10zM7 15l1.5 6h3L10 16.5M19 9.5a4 4 0 0 1 0 6"
      ),
      i(
        "book",
        "Book",
        "read guide docs learning tutorial",
        "M12 6C9.5 4 6 4 2.5 4.5V19c3.5-.5 7-.5 9.5 1.5 2.5-2 6-2 9.5-1.5V4.5C18 4 14.5 4 12 6zM12 6v14.5"
      ),
      i(
        "cap",
        "Mortarboard",
        "learn lesson teach education taught",
        "M12 4L1.5 9 12 14l10.5-5zM6 11.5V17c3.5 3 8.5 3 12 0v-5.5M21 10v6"
      ),
      i(
        "bulb",
        "Light bulb",
        "idea tip insight learned",
        "M8.5 16.5C5 13.5 5 9.5 6.5 7a6.3 6.3 0 0 1 11 0c1.5 2.5 1.5 6.5-2 9.5V18h-7zM9.5 21h5M12 17v-5M10 10l2 2 2-2"
      ),
      i(
        "checklist",
        "Checklist",
        "tasks todo plan list",
        "M10 6h10M10 12h10M10 18h10M3.5 6L5 7.5l2.5-3M3.5 12l1.5 1.5 2.5-3M3.5 18l1.5 1.5 2.5-3"
      ),
      i(
        "clipboard",
        "Clipboard",
        "tracker health symptoms notes form",
        "M5 5h14v16H5zM9 3h6v4H9zM8.5 12h7M8.5 16h5"
      ),
      i(
        "pulse",
        "Heartbeat",
        "health monitoring uptime chronic",
        "M2 12.5h4.5L9 6l4.5 13 3-9.5 1.5 3h4"
      ),
      i(
        "heart",
        "Heart",
        "love like health thanks",
        "M12 20.5C5 15.5 2.5 12 2.5 8.5A4.8 4.8 0 0 1 12 7a4.8 4.8 0 0 1 9.5 1.5c0 3.5-2.5 7-9.5 12z"
      ),
      i(
        "star",
        "Star",
        "favourite review best rating",
        "M12 3l2.7 6 6.5.6-4.9 4.3 1.5 6.4L12 17l-5.8 3.3 1.5-6.4-4.9-4.3L9.3 9z"
      ),
      i(
        "calendar",
        "Calendar",
        "date year review plan event",
        "M3.5 5h17v15.5h-17zM3.5 10h17M8 2.8V7M16 2.8V7M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"
      ),
      i(
        "hourglass",
        "Hourglass",
        "wait time slow patience",
        "M6 3h12M6 21h12M7.5 3c0 5 3 6 4.5 9-1.5 3-4.5 4-4.5 9M16.5 3c0 5-3 6-4.5 9 1.5 3 4.5 4 4.5 9"
      ),
      i(
        "coffee",
        "Coffee",
        "break morning side project",
        "M4 9h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10.5h1.5a2.8 2.8 0 0 1 0 5.6H17M8 3v3M12.5 3v3"
      ),
      i(
        "question",
        "Question",
        "help why faq",
        `${ring(12, 12, 9.5)}M9 9.5a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 17.5h.01`
      ),
    ],
  },
];

export const ICONS = new Map(ICON_GROUPS.flatMap((g) => g.icons).map((x) => [x.id, x]));

/** Groups narrowed to icons that answer to every word typed. */
export function findIcons(text: string) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return ICON_GROUPS;
  return ICON_GROUPS.map((g) => ({
    ...g,
    icons: g.icons.filter((x) => {
      const all = `${x.name} ${x.find} ${g.name}`.toLowerCase();
      return words.every((w) => all.includes(w));
    }),
  })).filter((g) => g.icons.length);
}
