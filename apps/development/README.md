# Development portfolio

[www.adammyoung.com](https://www.adammyoung.com): my
software engineering portfolio, presented as a synthwave CRT monitor with a
retro desktop inside it.

## What's on it

| Route                                       | Panel                                                                  |
| ------------------------------------------- | ---------------------------------------------------------------------- |
| `/`                                         | About                                                                  |
| `/careers`                                  | Careers                                                                |
| `/projects`                                 | Projects (TrailWise, ByHand, Chronicle, the photography site, Blurdle) |
| `/contact`                                  | Contact                                                                |
| `/privacy`                                  | Privacy (start menu and cookie banner)                                 |
| `/browser`                                  | Nightscape Navigator, the web browser                                  |
| `/arcade`                                   | The 8-bit games, one per project                                       |
| `/snake`, `/invaders`, `/matrix`, `/hacker` | Easter eggs                                                            |

Every panel has its own statically generated URL and opens as a window on the
desktop. Opening a window updates the URL and title shallowly, without a
navigation. The route list lives in `app/routes.ts`. `app/site.ts` holds the
site-wide metadata, which the layout, sitemap, robots, manifest, OG image and
JSON-LD all read.

## Desktop features

- **Full screen** (the default; toggled by stage controls, start menu, or `fullscreen` in the terminal): the monitor
  grows to fill the viewport, and the top control strip fades to the frame colour. It only fills the
  page; the browser's own full-screen mode is never used. Escape leaves. State lives in
  `useFullscreen` / `CrtStage` (`packages/crt`). `useFrameMorph` plays the change with transforms
  only (one layout, never an animated size); it is gated on
  `:root[data-motion="off"]` and `prefers-reduced-motion`.
- **Window snapping** (`Window` in `packages/ui`): drag a window against the left or right edge to
  fill that half, or the top to maximise; drag it off to restore it. Keyboard: Shift and an arrow
  key on the titlebar (Down restores). Not on touch, where windows already fill the screen.
- **Start menu** (`StartMenu` in `packages/ui`, items built in `app/desktop.tsx`): Portfolio,
  Programs, Diversions, colour theme, full screen, shut down. Keyboard: arrows, Right/Left
  for submenus, Escape.
- **Diversions folder**: the icon on the right of the desktop. A panel with `folder` shows the icons of
  every panel in that `group`, so a new game only needs `group: "diversions", desktop: false`.
- **Programs** (`app/programs/*`, each its own lazy chunk): Terminal, Text Editor, Paint,
  Calculator, Oracle (fortune/8-ball/dice), Display (themes). Registered in `app/panels.tsx`;
  `group`, `desktop: false` and `bare` control menu placement, icon and window chrome.
- **Terminal** (`app/terminal/core.ts`, pure and tested): fake filesystem seeded with the real
  pages, projects and blog posts (fetched from `/terminal-fs.json` on first open), `ls cd cat tree
  grep echo mkdir touch rm history open theme fullscreen poweroff …`, tab completion, and hidden
  things (try `sudo`, `rm -rf /`, `ls -a`, the Konami code).
- **Web browser** (`app/programs/browser`): tabs, history, and three kinds of page: made-up `.ay`
  sites (`pages.tsx`), my real sites in an iframe, and Wayback Machine captures for anything else (its
  own text plays it straight and never mentions that; the privacy page does).
  `nav.ts` (pure, tested) decides which. The slowness is acted out: a page can't throttle another
  site's traffic, so the view is uncovered strip by strip at the chosen modem's pace. A framed site
  must be in `frame-src` here (`security-headers.mjs`) and allow this origin in its own
  `frame-ancestors`; the ones that don't get a "refused" page with a link.
- **Arcade** (`app/programs/arcade.tsx`, games in `packages/games/src/arcade`): `project-extras.ts`
  ties each project to its game, sprite and `.ay` page.
- **Keyboard shortcuts** (`app/shortcuts.ts`): all Alt plus a key; Alt+/ lists them.
- **Secrets** (`app/secrets.ts` is the list and spoils them all): kept in localStorage, announced by
  `secrets-layer.tsx`, listed in the start menu once one has been found.
- **Shared state** (`app/shared`, `app/api`): the guestbook, arcade high scores, blog likes, the
  visitor counter, who's online, cat strokes and how often each secret has been found, in Upstash Redis. `rules.ts`
  says what may go in, `state.ts` is the API with the store passed in (tested), and only `server.ts`
  touches Redis. See `.env.example` for the variables. With none set the guestbook stays in the
  visitor's browser and the rest isn't shown. Entries go live at once, minus links and the worst
  words; to delete one, remove it from the `ay:guestbook:v1` list in Upstash's data browser, or a
  player from `ay:scores:v1:<game>` and `ay:scores:v1:week:<monday>:<game>`. Weeks start on Monday,
  UTC. "Online" counts networks heard from in the last 150 seconds. Scores are sent by the page, so the board runs on trust.
- **Pages** share the blog's surface through `app/panel-page.tsx`; each has an accent in
  `globals.css`. Cards light up under the pointer (`app/glow.ts`).
- **Themes**: synthwave, amber, green, ice, mono (+ two hidden). `theme <name>` in the terminal,
  Display, or the start menu; saved in localStorage and applied before first paint.
- **Cookie banner** is a fixed overlay; it never resizes the monitor.

## The blog

Posts are Markdown in `content/blog/<slug>.md`; images and GIFs in `public/blog/<slug>/`.

```md
---

title: "Post title"
description: "One or two sentences: the search result and social card text."
date: 2026-12-21
tags: [react, performance]
draft: false # true = hidden in production (visible in dev and the editor)
cover: /blog/<slug>/cover.png # optional
---
```

Start sections at `##` (the title is the `h1`). Full GFM works: tables, task lists, footnotes,
strikethrough, highlighted code, images. Raw HTML is dropped. `content/blog/markdown-showcase.md`
is a draft sample using every feature. To see drafts in a production build, set
`BLOG_INCLUDE_DRAFTS=1` (run `yarn workspace development build` directly; Turbo strips unknown env).

Routes: `/blog`, `/blog/<slug>`, `/blog/tags/<tag>`, `/blog/feed.xml` (RSS, full content).
All are statically generated, and all show inside the desktop's Blog window: the desktop lives in
the root layout, so moving between posts never reloads it or closes other windows. SEO: per-post title/description/canonical, Open Graph `article` +
Twitter cards with a generated image (`[slug]/opengraph-image.tsx`), `BlogPosting` and
`BreadcrumbList` JSON-LD (`Blog` on the index), sitemap entries with `lastmod`, RSS autodiscovery,
`noindex` for drafts and for an empty blog.

Write posts with the local editor: `yarn blog:edit` (see `apps/blog-editor/README.md`).

## How it's built

- **Content is MDX in `content/`**, compiled at build time and rendered as
  Server Components, so the prose ships no client JS. `app/desktop.tsx` is the
  one large client boundary, and a `<noscript>` fallback renders the same
  content as plain flow.
- **The scene is pure CSS.** The tube, curvature, scanlines, TV static (SVG
  `feTurbulence`), grid floor and sun come from `@portfolio/crt`, styled
  entirely from `@portfolio/design-tokens`. To retune the look, edit
  `packages/design-tokens/src/tokens.css`.
- **Games are lazy.** Each easter egg is a separate
  `dynamic(() => import(...), { ssr: false })` chunk, so PixiJS never reaches
  the initial bundle.
- **Motion is opt-out.** A blocking `<head>` script sets `data-motion` before
  first paint, using the saved preference or the OS `prefers-reduced-motion`
  setting. Every animation is gated on both the attribute and the media query,
  and the on-screen toggle flips it live.
- **Accessibility.** There's a skip link into the screen and visible focus
  rings. Windows are labelled dialogs, and modals trap focus. The canvas games
  report their state through `aria-live`, and there's an on-screen d-pad for
  touch.
- **Analytics are consent-gated.** `posthog-js` isn't in the bundle at all:
  `app/consent.ts` dynamic-imports it only once the visitor accepts, so anyone
  who hasn't answered or said no never downloads it. Events go through
  `capture()` in the same file, which is a no-op without consent. Requests are
  proxied through `/ingest` (see `next.config.mjs`). Vercel Analytics is
  cookieless.

## Performance

Every route is prerendered (`○`/`●` in the build output), so pages are served
from Vercel's CDN with no function invocation. On top of that,
`next.config.mjs` turns on:

- **React Compiler** (`reactCompiler`), which auto-memoises the client
  components. It needs `babel-plugin-react-compiler` as a dev dependency.
- **Inlined CSS** (`experimental.inlineCss`). The one stylesheet goes into the
  HTML, so first paint doesn't wait on a second request.
- **`optimizePackageImports`** for the `@portfolio/*` barrels, plus
  `removeConsole` and `poweredByHeader: false`.

Turbopack's filesystem cache is on by default for dev and build in Next 16.5,
and Vercel keeps `.next/cache` between deploys. Run `yarn analyze` to inspect
the bundles.

## Running it

```bash
yarn dev        # http://localhost:3000
yarn build
yarn analyze    # build with the bundle analyzer
yarn test       # terminal, calculator and paint logic (node --test)
```

## Environment variables

Copy `.env.example` to `.env.local`. Both variables are optional. Without a
token, analytics are simply off, and the `/ingest` rewrite falls back to the
EU host, so the build doesn't need either.

| Variable                            | Used by                     | Notes                                                                |
| ----------------------------------- | --------------------------- | -------------------------------------------------------------------- |
| `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` | Browser                     | PostHog project token. It's a public, browser-exposed key by design. |
| `NEXT_PUBLIC_POSTHOG_HOST`          | Browser + `/ingest` rewrite | PostHog ingestion host, e.g. `https://eu.i.posthog.com`.             |
