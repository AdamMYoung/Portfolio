"use client";

import type { Figure } from "@portfolio/blog/figure";
import { useEffect, useRef, useState } from "react";
import { drawFigure, editFigure, guide, report } from "@/lib/figure-agent";

/**
 * The editor's figure tools for AI agents, over WebMCP: the page registers
 * them with the browser, and an agent driving that browser can call them.
 * https://developer.chrome.com/docs/ai/webmcp/imperative-api
 *
 * They act on the open page only. Nothing here writes a file: a person looks
 * at the result and presses Save.
 */
export type AgentHost = {
  post: () => { slug: string; title: string; markdown: string; figures: Figure[] };
  /** The figure on the builder's canvas, or null when it's closed. */
  canvas: () => Figure | null;
  /** Shows a figure in the builder, opening it if need be (undoable). */
  show: (f: Figure) => Promise<void>;
  /** Opens the post's nth figure for editing. */
  open: (index: number) => Promise<void>;
  /** Puts what's on the canvas into the post, and closes the builder. */
  insert: () => void;
};

type Tool = {
  name: string;
  description: string;
  inputSchema: object;
  annotations?: { readOnlyHint?: boolean };
  execute: (input: unknown) => Promise<string>;
};
type ModelContext = {
  registerTool: (tool: Tool, options: { signal: AbortSignal }) => Promise<void> | undefined;
};

const none = { type: "object", properties: {} };
const FIGURE_FIELDS = {
  width: { type: "number", enum: [640, 800, 960] },
  height: { type: "number", description: "Leave out to fit the contents." },
  background: { type: "string", enum: ["panel", "grid", "none"] },
  caption: { type: "string" },
  alt: { type: "string" },
};

const tools = (host: () => AgentHost): Tool[] => {
  const text = (v: unknown) => (typeof v === "string" ? v : JSON.stringify(v));
  const closed = "No figure is open. Use draw_figure, or open_figure for one already in the post.";
  return [
    {
      name: "figure_guide",
      description:
        "How to draw figures for this blog: block kinds, their fields, icons, colours, layout advice and a full example. Read it once before drawing.",
      inputSchema: none,
      annotations: { readOnlyHint: true },
      execute: async () => text(guide()),
    },
    {
      name: "read_post",
      description:
        "The post open in the editor: title, slug, Markdown, and its figures in order. Use it to see what a diagram is for.",
      inputSchema: none,
      annotations: { readOnlyHint: true },
      execute: async () => text(host().post()),
    },
    {
      name: "draw_figure",
      description:
        "Draws a whole new figure (infrastructure diagram, flow, chart) on the builder's canvas, replacing what's there. Returns each block's position plus `problems` to fix with edit_figure. It isn't in the post until insert_figure.",
      inputSchema: {
        type: "object",
        properties: {
          ...FIGURE_FIELDS,
          blocks: {
            type: "array",
            description: "Blocks as described by figure_guide.",
            items: {
              type: "object",
              properties: {
                kind: { type: "string" },
                id: { type: "string", description: "Short and unique; arrows refer to it." },
              },
              required: ["kind", "id"],
              additionalProperties: true,
            },
          },
        },
        required: ["blocks"],
      },
      execute: async (input) => {
        const d = drawFigure(input);
        if (typeof d === "string") throw new Error(d);
        await host().show(d.figure);
        return text(report(d));
      },
    },
    {
      name: "edit_figure",
      description:
        "Changes the figure on the canvas. `set` changes only the fields given on the block with that id, or adds a block if the id is new; `remove` deletes blocks by id. Returns the same report as draw_figure.",
      inputSchema: {
        type: "object",
        properties: {
          ...FIGURE_FIELDS,
          set: {
            type: "array",
            items: {
              type: "object",
              properties: { id: { type: "string" } },
              required: ["id"],
              additionalProperties: true,
            },
          },
          remove: { type: "array", items: { type: "string" } },
          sequence: {
            type: "boolean",
            description: "Time everything again to appear in the order the arrows run.",
          },
        },
      },
      execute: async (input) => {
        const now = host().canvas();
        if (!now) throw new Error(closed);
        const d = editFigure(now, input);
        if (typeof d === "string") throw new Error(d);
        await host().show(d.figure);
        return text(report(d));
      },
    },
    {
      name: "read_figure",
      description: "The figure on the canvas in full, with any layout problems.",
      inputSchema: none,
      annotations: { readOnlyHint: true },
      execute: async () => {
        const now = host().canvas();
        if (!now) throw new Error(closed);
        return text({ figure: now, problems: report({ figure: now, notes: [] }).problems });
      },
    },
    {
      name: "open_figure",
      description: "Opens a figure that's already in the post, to change it.",
      inputSchema: {
        type: "object",
        properties: { index: { type: "number", description: "0 for the first, as in read_post." } },
        required: ["index"],
      },
      execute: async (input) => {
        if (host().canvas())
          throw new Error("The builder is already open. Insert or close that figure first.");
        const index = Number((input as { index?: unknown } | null)?.index);
        const count = host().post().figures.length;
        if (!Number.isInteger(index) || index < 0 || index >= count)
          throw new Error(`The post has ${count} figure${count === 1 ? "" : "s"}.`);
        await host().open(index);
        const now = host().canvas();
        return text(now ?? closed);
      },
    },
    {
      name: "insert_figure",
      description:
        "Puts the figure on the canvas into the post (where the cursor is, or over the one that was opened) and closes the builder. It does not save the post: the person does that.",
      inputSchema: none,
      execute: async () => {
        if (!host().canvas()) throw new Error(closed);
        host().insert();
        return "Inserted. A draft saves itself; if the post is published, ask the person to check the preview and press Save.";
      },
    },
  ];
};

/** Registers the tools while the editor is open. Returns how many are ready: 0
 *  where the browser has no WebMCP. */
export function useAgentTools(host: AgentHost): number {
  const latest = useRef(host);
  latest.current = host;
  const [ready, setReady] = useState(0);

  useEffect(() => {
    const api = (document as { modelContext?: ModelContext }).modelContext;
    if (!api?.registerTool) return;
    const gone = new AbortController();
    const all = tools(() => latest.current);
    Promise.all(all.map((t) => api.registerTool(t, { signal: gone.signal }))).then(
      () => !gone.signal.aborted && setReady(all.length),
      (e) => !gone.signal.aborted && console.warn("WebMCP tools were not registered:", e)
    );
    return () => gone.abort();
  }, []);

  return ready;
}
