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
  - It is stored as JSON in a ` ```figure ` fence and drawn by `packages/blog/src/figure.ts` as SVG
    with CSS animation: no script in the post, and the builder's canvas is the same renderer.
  - Keys: Space plays, Cmd/Ctrl+Z undoes, Cmd/Ctrl+D duplicates, arrows nudge (Shift for 10),
    Delete removes, Alt while dragging turns snapping off.
  - New block types: add the kind to `figure.ts` (type, `readBlock`, `drawBlock`), a tile to
    `lib/figure-library.ts` and its fields to `app/figure/inspector.tsx`.
- Save (Cmd/Ctrl+S) writes `apps/development/content/blog/<slug>.md`. The slug is locked once the
  post exists, because image paths use it. Untick **Draft** to publish; commit and push as usual.

`yarn workspace blog-editor test` runs the toolbar edit helpers' tests.
