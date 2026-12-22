# Blog editor (local only)

A tool for writing posts for `apps/development`. **It is never deployed**: no `build` script, no
Vercel config, bound to `127.0.0.1`, and every request is checked for a local `Host`, same origin
and an `x-blog-editor` header (`lib/guard.ts`) because it writes files.

```bash
yarn blog:edit      # http://127.0.0.1:3100
```

- Left: your posts, and an outline of the open one to jump about by. Top: the title, and three views:
  **Write**, **Split** and **Read**. The address says which post is open, so a reload comes back to it.
- **Details & publish**: description (with how it looks in search results), tags, cover, date,
  address, and a checklist of what to look at before publishing (`lib/checks.ts`).
- Markdown is coloured as you type (`lib/highlight.ts`), in a copy of the text drawn right behind a
  plain text box (`app/source-pane.tsx`), so undo, spelling and dictation work as usual. Any style
  that moves a letter has to apply to both layers.
- Type `/` on an empty line to add anything (`app/tools.ts` is the one list behind that menu and the
  toolbar). Lists carry on by themselves, Tab nests them, and a link pasted over words links them
  (`lib/typing.ts`). Cmd/Ctrl+/ lists the shortcuts.
- **Drafts save themselves** about a second after the last change. A new post starts once it has a
  title, since that names the file. A published post only changes when you press Save. If something
  else changes a draft's file meanwhile (git, another editor), autosave stops and says so.
- Unsaved work is also kept in the browser, and offered back if a window or the server goes away.
- Source on the left of the split, **preview on the right rendered by the blog's own pipeline and
  CSS** (`@portfolio/blog`), so it is what the post will look like, fonts and theme included.
- Each figure shows as one line in the source, like `⟦📊 Figure: its caption⟧`, instead of its JSON
  (`lib/chips.ts`; the saved file is unchanged). Double-click it to edit the figure, cut and paste it
  to move it, Backspace twice to delete it. **▸ Figure code** shows the JSON. A figure whose JSON is
  broken always shows in full, so you can mend it.
- **Windows stay in sync.** Open the same post in as many windows as you like, in any browser: text,
  details, saves and the figure builder's canvas follow along as you go, and edits made at the same
  time are merged. The sidebar says how many other windows are on the post. It runs through this
  server's memory (`app/use-live.ts`, `lib/live-hub.ts`), so unsaved work lasts as long as a window
  has it open. A new post joins in once it has been saved.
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
- **Build a cover**, in Details, opens the cover builder: ready-made covers by topic (the likeliest for
  the post first), backgrounds, icons, colours, arrangements, frames and optional words. **Use as
  cover** saves a JPEG with the post's images and sets it; **Download PNG** keeps a copy.
  - A cover is a small recipe (`lib/cover.ts`) drawn as SVG, 1200 × 630. The saved image carries that
    recipe inside it, so opening the builder on it later picks up where you left off.
  - New icon: one path in `lib/cover-icons.ts`. New background or colours: `lib/cover-scenes.ts`. New
    preset: one line in `lib/cover-presets.ts`.
- Save (Cmd/Ctrl+S) writes `apps/development/content/blog/<slug>.md`. The slug is locked once the
  post exists, because image paths use it. **Publish**, in Details, saves it as published; it goes live
  when you commit and push.

`yarn workspace blog-editor test` runs the tests for everything in `lib`.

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

- You can watch in your own browser: open the same post there and it follows Claude's window,
  builder included.
- The tools only change the open post. A draft then saves itself, like any other edit; a published
  post waits for you to check the preview and press Save, in either window. Every change can be undone in the builder until the figure is inserted.
- `draw_figure` and `edit_figure` answer with `problems` (overlaps, arrows through blocks, cut-off
  text), because an agent can't see what it placed. The checks are in `lib/figure-agent.ts`, the
  tools in `app/figure/agent-tools.ts`.
- `chrome-devtools-mcp` is pinned to 1.16.0. 1.17.0 finds tools by an id that only Chrome 159 and
  later sends: on anything older it lists one tool of the seven and can't call it.
- WebMCP is experimental and off in an ordinary Chrome window, where the editor works as usual
  without it. Claude in Chrome (`/chrome`) doesn't discover WebMCP tools yet.
