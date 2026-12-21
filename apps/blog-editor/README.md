# Blog editor (local only)

A tool for writing posts for `apps/development`. **It is never deployed**: no `build` script, no
Vercel config, bound to `127.0.0.1`, and every request is checked for a local `Host`, same origin
and an `x-blog-editor` header (`lib/guard.ts`) because it writes files.

```bash
yarn blog:edit      # http://127.0.0.1:3100
```

- Left: your posts (drafts included). Top: title, slug, date, tags, draft, cover, description.
- Source on the left of the split, **preview on the right rendered by the blog's own pipeline and
  CSS** (`@portfolio/blog`), so it is what the post will look like, fonts and theme included.
- Toolbar: headings, bold/italic/strike/code, link, lists, task list, quote, code block, table,
  rule, footnote, image/GIF.
- Images/GIFs: use the button, drag onto the source, or paste. The file is copied to
  `apps/development/public/blog/<slug>/` (name cleaned, never overwritten) and `![alt](/blog/<slug>/…)`
  is inserted with the alt text selected. Preview serves those files at the same URLs as the site.
- **📊 Figure** opens the figure builder: charts, diagrams and animated illustrations made from
  blocks. Drag blocks onto the canvas (or click), drag from a block's pink dot to another block to
  connect them, edit the selection on the right, and time everything on the timeline underneath.
  Chart data is a small grid you can paste a spreadsheet range or CSV into. Click a figure in the
  preview to edit it again.
  - For infrastructure: **services** (30 to start from, each a card with an icon, a second line, a
    ×n count and a status light), **boundaries** (titled outlines for a provider, region or network;
    what sits inside moves with them), **step numbers** that count up, and notes. Find any of them
    with the search box. Arrows can be straight, curved or elbowed, and leave from a chosen side.
  - Select several to line them up, even out the gaps, or draw a boundary round them
    (Cmd/Ctrl+G). With nothing selected you can set the figure to Wide or Widest.
  - It is stored as JSON in a ` ```figure ` fence and drawn by `packages/blog/src/figure.ts` as SVG
    with CSS animation: no script in the post, and the builder's canvas is the same renderer.
  - Keys: Space plays, Cmd/Ctrl+Z undoes, Cmd/Ctrl+D duplicates, arrows nudge (Shift for 10),
    Delete removes, Alt while dragging turns snapping off.
  - New service icons: one path in `packages/blog/src/figure-glyphs.ts` (generic, no vendor logos).
  - New block types: add the kind to `figure.ts` (type, `readBlock`, `drawBlock`), a tile to
    `lib/figure-library.ts` and its fields to `app/figure/inspector.tsx`.
- Save (Cmd/Ctrl+S) writes `apps/development/content/blog/<slug>.md`. The slug is locked once the
  post exists, because image paths use it. Untick **Draft** to publish; commit and push as usual.

`yarn workspace blog-editor test` runs the toolbar edit helpers' tests.

## Let Claude draw the figures (WebMCP)

The editor registers its figure tools with the browser through
[WebMCP](https://developer.chrome.com/docs/ai/webmcp), so Claude Code can draw on the builder's
canvas while you watch:

1. `yarn blog:edit`
2. Run `claude` in the repo root and approve the `blog-editor-browser` server from `.mcp.json`.
3. Ask, for example: "Open http://127.0.0.1:3100 and use its WebMCP tools to draw how a request
   gets from the CDN to Postgres, then insert it."

Claude opens its own Chrome window (150 or later), with its own profile. The sidebar says
"7 figure tools ready for an agent" when the tools are there: `figure_guide`, `read_post`,
`draw_figure`, `edit_figure`, `read_figure`, `open_figure`, `insert_figure`.

- Nothing is written to disk by the tools: you check the preview and press Save, **in Claude's
  window**. Every change can be undone in the builder until the figure is inserted.
- `draw_figure` and `edit_figure` answer with `problems` (overlaps, arrows through blocks, cut-off
  text), because an agent can't see what it placed. The checks are in `lib/figure-agent.ts`, the
  tools in `app/figure/agent-tools.ts`.
- `chrome-devtools-mcp` is pinned to 1.16.0. 1.17.0 finds tools by an id that only Chrome 159 and
  later sends: on anything older it lists one tool of the seven and can't call it.
- WebMCP is experimental and off in an ordinary Chrome window, where the editor works as usual
  without it. Claude in Chrome (`/chrome`) doesn't discover WebMCP tools yet.
