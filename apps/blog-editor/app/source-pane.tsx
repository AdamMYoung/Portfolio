"use client";

import {
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
  type Ref,
  type RefObject,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { View } from "@/lib/chips";
import type { Edit } from "@/lib/edit";
import { highlight } from "@/lib/highlight";
import { enter, pasteLink, slashAt, surround, tab } from "@/lib/typing";
import { Icon } from "./icons";
import { findTools, TOOLS, type Tool } from "./tools";

export type SourceHandle = {
  /** How far down the text a place in it is, in pixels. */
  yOf: (pos: number) => number;
};

type Props = {
  ref?: Ref<SourceHandle>;
  area: RefObject<HTMLTextAreaElement | null>;
  view: View;
  /** Something was typed, pasted, cut or undone. */
  onType: (ta: HTMLTextAreaElement) => void;
  /** Makes an edit that the browser can undo. */
  edit: (fn: (text: string, start: number, end: number) => Edit) => void;
  onTool: (tool: Tool, slashFrom?: number) => void;
  onFigure: (chip: View["chips"][number]) => void;
  onImages: (files: File[]) => void;
  onFocus: () => void;
  onScroll: () => void;
};

/** The place `pos` characters into an element's text. */
function pointAt(root: Node, pos: number): [Node, number] {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let left = pos;
  let last: Node = root;
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const len = n.nodeValue?.length ?? 0;
    // The start of a piece, not the end of the one before: that's a line up.
    if (left < len) return [n, left];
    left -= len;
    last = n;
  }
  return [last, last.nodeValue?.length ?? 0];
}

/** Where the writing happens: a plain text box, so everything a text box can do
 *  still works, over a coloured copy of the same text that shows through it. */
export function SourcePane({
  ref,
  area,
  view,
  onType,
  edit,
  onTool,
  onFigure,
  onImages,
  onFocus,
  onScroll,
}: Props) {
  const under = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [dropping, setDropping] = useState(false);
  /** The `/` menu: where its slash is, what's typed after it, what's picked. */
  const [slash, setSlash] = useState<{
    from: number;
    query: string;
    pick: number;
    x: number;
    y: number;
  } | null>(null);
  /** A `/` that Escape was pressed on stays an ordinary slash. */
  const ignored = useRef(-1);
  const pieces = useMemo(() => highlight(view.text), [view.text]);
  const found = slash ? findTools(slash.query) : [];

  const rectAt = (pos: number) => {
    const el = under.current;
    if (!el) return null;
    const range = document.createRange();
    const [node, at] = pointAt(el, pos);
    range.setStart(node, at);
    range.collapse(true);
    // Between lines there's no box to measure: take the character's instead.
    const r = range.getClientRects()[0];
    if (r?.height) return r;
    range.setEnd(node, Math.min(at + 1, node.nodeValue?.length ?? 0));
    return range.getBoundingClientRect();
  };
  useImperativeHandle(ref, () => ({
    yOf: (pos) => {
      const el = under.current;
      const r = rectAt(pos);
      return el && r ? r.top - el.getBoundingClientRect().top + el.scrollTop : 0;
    },
  }));

  const lookForSlash = (ta: HTMLTextAreaElement) => {
    const s = ta.selectionStart === ta.selectionEnd ? slashAt(ta.value, ta.selectionStart) : null;
    if (!s) ignored.current = -1;
    if (!s || s.from === ignored.current) return setSlash(null);
    const r = rectAt(s.from);
    const box = under.current?.getBoundingClientRect();
    if (!r || !box) return;
    // Below the line, or above it when there isn't room.
    const y = r.bottom - box.top;
    setSlash({
      ...s,
      pick: slash?.from === s.from && slash.query === s.query ? slash.pick : 0,
      x: r.left - box.left,
      y: y + 330 > box.height && y > 330 ? -(box.height - (r.top - box.top)) : y,
    });
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: keeps the picked one in sight
  useLayoutEffect(() => {
    menu.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [slash?.pick]);
  // The two layers scroll as one, also when the text is changed from elsewhere.
  // biome-ignore lint/correctness/useExhaustiveDependencies: after every change of text
  useLayoutEffect(() => {
    if (under.current && area.current) under.current.scrollTop = area.current.scrollTop;
  }, [view.text]);

  const choose = (t: Tool | undefined) => {
    if (!t || !slash) return;
    setSlash(null);
    onTool(t, slash.from);
  };

  /** A figure's chip acts as one character: stepped over, and selected before
   *  it's deleted (so the browser can undo it). */
  const onChipKey = (e: KeyboardEvent<HTMLTextAreaElement>): boolean => {
    const ta = e.currentTarget;
    const [from, to] = [ta.selectionStart, ta.selectionEnd];
    const whole = view.chips.find((c) => c.start === from && c.end === to);
    if (whole && e.key === "Enter") {
      e.preventDefault();
      onFigure(whole);
      return true;
    }
    if (from !== to || e.shiftKey) return false;
    const back = e.key === "Backspace" || e.key === "ArrowLeft";
    if (!back && e.key !== "Delete" && e.key !== "ArrowRight") return false;
    const chip = view.chips.find((c) =>
      back ? from > c.start && from <= c.end : from >= c.start && from < c.end
    );
    if (!chip) return false;
    e.preventDefault();
    if (e.key.startsWith("Arrow")) {
      const at = back ? chip.start : chip.end;
      ta.setSelectionRange(at, at);
    } else ta.setSelectionRange(chip.start, chip.end);
    return true;
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (slash && found.length) {
      const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
      if (step) {
        e.preventDefault();
        return setSlash({ ...slash, pick: (slash.pick + step + found.length) % found.length });
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        return choose(found[slash.pick]);
      }
    }
    if (slash && e.key === "Escape") {
      e.preventDefault();
      ignored.current = slash.from;
      return setSlash(null);
    }
    const ta = e.currentTarget;
    if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey) {
      const tool = TOOLS.find((t) => t.key?.toLowerCase() === e.key.toLowerCase());
      if (!tool) return;
      e.preventDefault();
      return onTool(tool);
    }
    if (e.metaKey || e.ctrlKey || e.altKey || onChipKey(e)) return;
    const [from, to] = [ta.selectionStart, ta.selectionEnd];
    const next =
      e.key === "Enter" && !e.shiftKey
        ? enter(ta.value, from, to)
        : e.key === "Tab"
          ? tab(ta.value, from, to, e.shiftKey)
          : surround(ta.value, from, to, e.key);
    if (!next) return;
    e.preventDefault();
    edit(() => next);
  };

  const onSelect = (ta: HTMLTextAreaElement) => {
    const at = ta.selectionStart;
    const chip =
      at === ta.selectionEnd ? view.chips.find((c) => at > c.start && at < c.end) : undefined;
    if (chip) ta.setSelectionRange(chip.end, chip.end);
    if (slash) lookForSlash(ta);
  };

  const onPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const files = [...e.clipboardData.files].filter((f) => f.type.startsWith("image/"));
    if (files.length) {
      e.preventDefault();
      return onImages(
        files.map(
          (f) =>
            new File([f], `pasted-${Date.now()}.${f.type.split("/")[1] ?? "png"}`, { type: f.type })
        )
      );
    }
    const ta = e.currentTarget;
    const next = pasteLink(
      ta.value,
      ta.selectionStart,
      ta.selectionEnd,
      e.clipboardData.getData("text/plain")
    );
    if (!next) return;
    e.preventDefault();
    edit(() => next);
  };
  const onDrop = (e: DragEvent) => {
    if (!e.dataTransfer.files.length) return;
    e.preventDefault();
    setDropping(false);
    onImages([...e.dataTransfer.files]);
  };

  return (
    <div className="ed__source" data-drop={dropping}>
      <div ref={under} className="ed__src ed__under" aria-hidden="true">
        {pieces.map((p, i) =>
          p.kind === "text" ? (
            p.text
          ) : (
            <span key={i} className={`md-${p.kind}`}>
              {p.text}
            </span>
          )
        )}
        {"\n"}
      </div>
      <textarea
        ref={area}
        className="ed__src"
        value={view.text}
        aria-label="Post, in Markdown. Drop or paste images here."
        placeholder="Start writing… Type / to add a heading, list, image or figure."
        spellCheck
        onChange={(e) => {
          onType(e.target);
          lookForSlash(e.target);
        }}
        onKeyDown={onKeyDown}
        onSelect={(e) => onSelect(e.currentTarget)}
        onBlur={() => setSlash(null)}
        onDoubleClick={(e) => {
          const at = e.currentTarget.selectionStart;
          const chip = view.chips.find((c) => at >= c.start && at <= c.end);
          if (chip) onFigure(chip);
        }}
        onScroll={(e) => {
          if (under.current) under.current.scrollTop = e.currentTarget.scrollTop;
          if (slash) setSlash(null);
          onScroll();
        }}
        onFocus={onFocus}
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          setDropping(true);
        }}
        onDragLeave={() => setDropping(false)}
        onDrop={onDrop}
        onPaste={onPaste}
      />
      {dropping ? <p className="ed__drop">Drop to add the image here</p> : null}
      {slash && found.length ? (
        <div
          ref={menu}
          className="ed-slash"
          role="listbox"
          aria-label="Add to the post"
          style={
            slash.y < 0 ? { left: slash.x, bottom: -slash.y } : { left: slash.x, top: slash.y }
          }
        >
          {found.map((t, i) => (
            <div
              key={t.id}
              role="option"
              tabIndex={-1}
              aria-selected={i === slash.pick}
              className="ed-slash__item"
              onPointerMove={() => i !== slash.pick && setSlash({ ...slash, pick: i })}
              onPointerDown={(e) => {
                e.preventDefault(); // the text keeps the focus
                choose(t);
              }}
            >
              <Icon name={t.icon} />
              <span>
                {t.name}
                <small>{t.hint}</small>
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
