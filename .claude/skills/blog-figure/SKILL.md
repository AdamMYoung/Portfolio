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
- Label an arrow only when the label adds something, such as "miss", "webhook" or "async". Set `flow: true` on every arrow that carries live traffic, side calls and calls to stores included, not just the main path. Leave it off only where nothing moves, such as a plain association. Dashed is for asynchronous or optional calls.
- Plan the timing with the layout: see "Time it".
- Write a caption that says what to take from the figure, not "Architecture diagram".

## Time it

The automatic order (no `delay` anywhere, or `sequence: true`) shows every `group` at 0s, before what is in it. That is fine for a figure with no groups. With groups, set `delay` yourself on every block that doesn't start at 0. This replaces the guide's advice to leave `delay` out.

- **A group and everything inside it share one `delay`**, stores included, so a provider arrives as one piece. Nested groups come in with the outer one.
- **An arrow starts when its source has finished:** the source's `delay` + `dur`.
- **A target starts just before its arrow lands:** the arrow's `delay` + about 0.4 for the usual 0.6 `dur`. With several arrows in, go by the last one.
- **Arrows into a group, or anything in it, start together**, once all their sources are there, so none is left pointing at an empty space.
- **Arrows between blocks in the same group** start once the group has finished.
- Blocks at the same step share a `delay`. Moving dots start by themselves when their arrow is drawn.

With 0.6 entrances that gives: users 0, first arrows 0.6, first services 1, next arrows 1.6, provider and contents 2, arrows out of it and inside it 2.6, and so on.

## Draw, check, fix

1. `draw_figure` with every block in one call. It replaces whatever is on the canvas, so if a figure is already open there, check with Adam first.
2. Read `ignored` (values that weren't accepted) and `problems` (overlaps, arrows through blocks, cut-off text).
3. Fix both with `edit_figure`, sending only the blocks and fields that change. Repeat until both are empty. After adding or removing steps, retime everything by the rules in "Time it". Pass `sequence: true` only if there are no groups, since it undoes grouped timing.
4. Take a screenshot and look at it. The checks don't judge balance, crowding, timing or whether it makes sense. Fix what looks wrong.
5. Play it from the start and check the order: no arrow before its source, no group before its contents, and dots on every live arrow.
6. If the same problem survives three attempts, simplify the figure instead of nudging it.

To change a figure already in the post: `read_post`, then `open_figure` with its index (0 is the first), then `edit_figure`.

## Hand it over

1. `insert_figure` puts it in the post at the cursor, or at the end if there was none. If Adam wants to adjust it first, leave it open in the builder and say so.
2. Take a screenshot of the preview to confirm it reads at post width.
3. Don't press Save or edit the post file unless Adam asks. A draft saves itself about a second after `insert_figure`: check that the top bar says "Saved", and tell him if it doesn't. A published post waits for Save, so tell him it is unsaved. Editor windows on the same post sync live, so he can watch and save from his own browser: it only has to be open on the same post. Leave Claude's window and the editor running.
4. Say in a line or two what the figure shows, and anything assumed or left out.

## When it doesn't work

- **No tools listed:** reload the page and list again. The sidebar should say "7 figure tools ready for an agent". If it doesn't, Chrome is older than 150 or was started without `--enable-features=WebMCP`.
- **Only one tool listed:** `chrome-devtools-mcp` is 1.17.0 or later with Chrome older than 159. Keep the 1.16.0 pin in `.mcp.json`, or update Chrome.
- **"No figure is open":** use `draw_figure`, or `open_figure` for one in the post.
- **Still stuck:** say what failed. As a fallback, offer to write the figure as a ```` ```figure ```` JSON block in the post's Markdown, using `packages/blog/src/figure.ts` for the format.
