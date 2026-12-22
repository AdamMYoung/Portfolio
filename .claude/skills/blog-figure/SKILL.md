---
name: "blog-figure"
description: "Draw or change an animated diagram, infrastructure flow or chart for a post on Adam's portfolio blog, using the local blog editor's WebMCP figure tools. Use when asked for a blog figure or diagram."
---

# Blog figure

Draws figures for posts in the AdamMYoung/Portfolio repo on the blog editor's own canvas, so Adam can watch, adjust and save. The editor is `apps/blog-editor`, local only, at http://127.0.0.1:3100.

## Before drawing

1. Work from the Portfolio repo root. The `blog-editor-browser` MCP server in its `.mcp.json` must be connected. If its tools are missing, ask Adam to approve it with `/mcp` or restart `claude` in the repo root. Don't swap in Claude in Chrome: it doesn't discover WebMCP tools.
2. If nothing answers on port 3100, start `yarn blog:edit` in the background. If it is already running, use it as it is.
3. Open http://127.0.0.1:3100 with the browser server. Its calls need a `pageId`: get it from `list_pages`.
4. Call `list_webmcp_tools`. Expect seven: `figure_guide`, `read_post`, `draw_figure`, `edit_figure`, `read_figure`, `open_figure`, `insert_figure`. Run them with `execute_webmcp_tool`, with `input` as a JSON string.
5. For an existing post, open it from the sidebar, then `read_post` to see what the figure has to explain. Switching posts can lose unsaved text, so check for unsaved changes first.
6. Call `figure_guide` once. It is the authority on block kinds, fields, icons and colours: go by it over anything here.

## Get the facts right

A diagram of a real system must match the system. Read the code, config or post it describes, and take service names, providers and the direction of each call from there. Leave out what can't be confirmed, or ask. Never invent numbers for a chart.

## Plan it

- One figure, one idea. Above about 10 services, split it or show less detail.
- List the nodes, what sits in which provider, and each arrow with its direction. Then place them.
- Main flow left to right in columns; stores and side services below what uses them.
- `group` blocks mark providers, networks or regions. Vendors go in labels and group titles, since the icons are generic.
- One colour per meaning, used the same way throughout.
- Label an arrow only when the label adds something, such as "miss", "webhook" or "async". Use `flow` on the main path only, and dashed for asynchronous or optional calls.
- Leave out `delay`, so blocks appear in the order the arrows run.
- Write a caption that says what to take from the figure, not "Architecture diagram".

## Draw, check, fix

1. `draw_figure` with every block in one call. It replaces whatever is on the canvas, so if a figure is already open there, check with Adam first.
2. Read `ignored` (values that weren't accepted) and `problems` (overlaps, arrows through blocks, cut-off text).
3. Fix both with `edit_figure`, sending only the blocks and fields that change. Repeat until both are empty. After adding or removing steps, pass `sequence: true` to retime everything.
4. Take a screenshot and look at it. The checks don't judge balance, crowding or whether it makes sense. Fix what looks wrong.
5. If the same problem survives three attempts, simplify the figure instead of nudging it.

To change a figure already in the post: `read_post`, then `open_figure` with its index (0 is the first), then `edit_figure`.

## Hand it over

1. `insert_figure` puts it in the post at the cursor, or at the end if there was none. If Adam wants to adjust it first, leave it open in the builder and say so.
2. Take a screenshot of the preview to confirm it reads at post width.
3. Don't press Save or edit the post file unless Adam asks. Tell him it is unsaved and that he must save it in the browser window Claude opened, not his usual Chrome. Leave that window and the editor running.
4. Say in a line or two what the figure shows, and anything assumed or left out.

## When it doesn't work

- **No tools listed:** reload the page and list again. The sidebar should say "7 figure tools ready for an agent". If it doesn't, Chrome is older than 150 or was started without `--enable-features=WebMCP`.
- **Only one tool listed:** `chrome-devtools-mcp` is 1.17.0 or later with Chrome older than 159. Keep the 1.16.0 pin in `.mcp.json`, or update Chrome.
- **"No figure is open":** use `draw_figure`, or `open_figure` for one in the post.
- **Still stuck:** say what failed. As a fallback, offer to write the figure as a ```` ```figure ```` JSON block in the post's Markdown, using `packages/blog/src/figure.ts` for the format.
