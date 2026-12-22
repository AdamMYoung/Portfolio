"use client";

import { type RefObject, useEffect, useRef, useState } from "react";
import type { View } from "@/lib/chips";
import type { Heading } from "@/lib/highlight";
import type { SourceHandle } from "./source-pane";

type Props = {
  area: RefObject<HTMLTextAreaElement | null>;
  source: RefObject<SourceHandle | null>;
  reader: RefObject<HTMLElement | null>;
  outline: Heading[];
  chips: View["chips"];
};

/** How far below the top edge the two sides are lined up. */
const LINE = 24;

/** Where `y` falls on the other side, going by the places both sides share. */
const across = (y: number, pairs: [number, number][]) => {
  const i = Math.max(
    1,
    pairs.findIndex(([a]) => a >= y)
  );
  const [a0, b0] = pairs[i - 1] ?? [0, 0];
  const [a1, b1] = pairs[i] ?? [a0, b0];
  return a1 > a0 ? b0 + ((y - a0) / (a1 - a0)) * (b1 - b0) : b0;
};

/** Keeps the writing and the preview at the same place, whichever is scrolled.
 *  Headings and figures are what they're lined up by. */
export function useScrollSync(p: Props) {
  const now = useRef(p);
  now.current = p;
  /** Which side is being scrolled; the other one follows. */
  const lead = useRef<"source" | "reader">("source");
  const frame = useRef(0);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    const sides = [
      ["source", now.current.area.current],
      ["reader", now.current.reader.current],
    ] as const;
    const offs = sides.map(([name, el]) => {
      const take = () => {
        lead.current = name;
      };
      const events = ["wheel", "pointerdown", "keydown", "touchstart"] as const;
      for (const e of events) el?.addEventListener(e, take, { passive: true });
      return () => {
        for (const e of events) el?.removeEventListener(e, take);
      };
    });
    return () => {
      for (const off of offs) off();
      cancelAnimationFrame(frame.current);
    };
  }, []);

  const follow = () => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const { area, source, reader, outline, chips } = now.current;
      const [ta, el, src] = [area.current, reader.current, source.current];
      if (!ta || !el || !src) return;
      const top = el.getBoundingClientRect().top - el.scrollTop;
      const heads = outline.map((h) => ({ at: h.at, y: src.yOf(h.at) }));
      const ours = [...heads, ...chips.map((c) => ({ at: c.start, y: src.yOf(c.start) }))]
        .sort((a, b) => a.at - b.at)
        .map((x) => x.y);
      const theirs = [
        ...el.querySelectorAll(
          ".blog-prose :is(h2, h3, h4)[id]:not(#footnote-label), .blog-prose .fig"
        ),
      ].map((x) => x.getBoundingClientRect().top - top);
      const same = ours.length === theirs.length;
      const pairs: [number, number][] = [
        [0, 0],
        ...(same ? ours.map((y, i): [number, number] => [y, theirs[i] ?? 0]) : []),
        [ta.scrollHeight, el.scrollHeight],
      ];

      const fromSource = lead.current === "source";
      const [a, b] = fromSource ? [ta, el] : [el, ta];
      const last = a.scrollHeight - a.clientHeight;
      if (a.clientHeight && b.clientHeight) {
        // Lined up just below the top edge, where a jump puts a heading.
        const line = Math.min(LINE, a.scrollTop);
        const y = across(
          a.scrollTop + line,
          fromSource ? pairs : pairs.map(([s, r]): [number, number] => [r, s])
        );
        b.scrollTop = a.scrollTop > last - 2 ? b.scrollHeight : y - line;
      }

      const seen = ta.clientHeight ? heads.map((h) => h.y) : theirs;
      const box = ta.clientHeight ? ta : el;
      setActive(seen.filter((h) => h <= box.scrollTop + box.clientHeight * 0.3).length - 1);
    });
  };

  return {
    /** The heading being read, by its place in the outline. */
    active,
    onSource: () => lead.current === "source" && follow(),
    onReader: () => lead.current === "reader" && follow(),
    /** Brings a place in the source to the top. */
    jump: (at: number) => {
      lead.current = "source";
      const { area, source } = now.current;
      area.current?.scrollTo({ top: (source.current?.yOf(at) ?? 0) - LINE });
      follow();
    },
  };
}
