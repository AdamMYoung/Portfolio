# CLAUDE.md

Monorepo: Turborepo + Yarn 4 workspaces. Node 24 (`.nvmrc`). Lint/format via
Biome 2 (`biome.json`) everywhere, including `apps/photography` and Markdown —
not ESLint/Prettier. Yarn's `npmMinimalAgeGate` (1 day) rejects
just-published versions; pick an older release rather than bypassing it.

## Layout

- `apps/development` — the CRT-desktop portfolio. Next 16 App Router, React 19,
  Tailwind v4, MDX (`@next/mdx`, Turbopack — plugins referenced by name in
  `next.config.mjs`, not imported).
- `apps/photography` — Next 16 **Pages Router** app (React Three Fiber gallery,
  photos from Cloudflare R2). Don't move it to the App Router as a side effect;
  it doesn't use the `@portfolio/*` packages and extends its own tsconfig.
- `packages/design-tokens` (`@portfolio/design-tokens`) — CSS custom properties +
  Tailwind `@theme` bridge + JS palette. The one place to change the look.
- `packages/crt` (`@portfolio/crt`) — CSS-only CRT + synthwave stage.
- `packages/ui` (`@portfolio/ui`) — retro window manager / desktop kit.
- `packages/games` (`@portfolio/games`) — PixiJS easter eggs, one lazy module each, plus
  `src/arcade/`: 160×144 canvas carts (`Cartridge`), no Pixi, one per project. A cart names its thumb
  control (`touch`: slider, stick or tap) and big button (`fire`). Run `yarn test` after
  changing one: the tests mash every cart's buttons.
- `packages/blog` (`@portfolio/blog`) — the blog's Markdown pipeline (unified: GFM,
  highlight, heading ids), frontmatter parser, post loader, `PostArticle` and `.blog-*`
  CSS. Shared by the blog and the editor so the editor's preview is exact. Classes: `blog-*`.
  Figures (` ```figure ` JSON → animated SVG) are `figure.ts`/`figure.css`, classes `fig-*`.
- `apps/blog-editor` — **local-only** post editor (`yarn blog:edit`, http://127.0.0.1:3100).
  Never deployed: it has no `build` script (so `turbo build` skips it), no Vercel config,
  and its dev script is `edit`, not `dev`, so `yarn dev` doesn't start it. Writes
  `apps/development/content/blog/*.md` and `public/blog/<slug>/*`.
  To draw a figure for a post, use its WebMCP tools through the `blog-editor-browser` MCP server
  (`.mcp.json`): start the editor, open it, `list_webmcp_tools`, call `figure_guide` first.

## Conventions

- Packages ship **source** (`main`/`exports` point at `src/*.ts[x]`); the app
  transpiles them via `transpilePackages`. No build step in packages.
- Package CSS is exposed as one `./styles.css` export and `@import`ed from the
  app's `globals.css` (App Router disallows component-level global CSS). Class
  namespaces: `crt-*`, `sw-*` (crt), `rd-*` (ui), `pg-*` (games), `nv-*` (the desktop's web browser).
- Keep the initial JS bundle lean: content stays in Server Components; anything
  pulling PixiJS must be behind `dynamic(() => import(...), { ssr: false })`.
- Shared state in `apps/development` goes through `app/shared` (`rules.ts` validates on both sides,
  `state.ts` is the tested API, `server.ts` the only Redis client; keys start `ay:`). Everything must
  still work with no Redis configured, and anything new stored needs a line on the privacy page.
- Analytics: never `import posthog from "posthog-js"` in components. Call
  `capture()` from the app's `consent.ts`, which lazy-loads PostHog only after
  consent. PostHog is the only analytics (plus cookieless Vercel Analytics).
- Colour themes are `:root[data-theme]` overrides of the token primitives
  (`design-tokens/src/themes.css` + `themes.ts`). Glows use `rgba(var(--glow-rgb), a)`, never a
  hard-coded cyan, so themes retint them.
- Every animation must be gated on `:root[data-motion="off"]` **and**
  `@media (prefers-reduced-motion: reduce)`.
- TS is the native compiler (`typescript@7`), bundler module resolution,
  `noUncheckedIndexedAccess` on — index access needs guarding.

## Commands

`yarn dev` · `yarn build` · `yarn typecheck` · `yarn lint` · `yarn test` (turbo: games,
blog, development, photography, blog-editor — all `node --test`/plain node, no framework) · `yarn blog:edit`

CI (`.github/workflows/ci.yml`) runs lint, typecheck and test. Both sites send a
Content-Security-Policy (`security-headers` in each app): a new third-party script, connection or
frame needs adding there. Each site has a privacy page that must match what the code collects.
