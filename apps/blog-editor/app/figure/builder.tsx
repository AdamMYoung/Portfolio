"use client";

import {
  type Arrow,
  arrowShape,
  type Block,
  type Figure,
  groupTitle,
  MAX_HEIGHT,
  MIN_HEIGHT,
  readBlock,
  renderBlocks,
  renderSvg,
} from "@portfolio/blog/figure";
import {
  type DragEvent,
  type KeyboardEvent,
  type PointerEvent,
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { EMPTY, freshId, insert, LIBRARY, place, TEMPLATES, type Tile } from "@/lib/figure-library";
import {
  align,
  type Box,
  boundsOf,
  distribute,
  duplicate,
  type Guide,
  hit,
  moveBy,
  type Point,
  patch,
  remove,
  reorder,
  sequence,
  snapMove,
  totalTime,
  withContents,
  wrapInGroup,
} from "@/lib/figure-ops";
import { Inspector } from "./inspector";
import { Timeline } from "./timeline";

/* ---- undo history --------------------------------------------------- */
type History = { past: Figure[]; now: Figure; next: Figure[]; key: string };
type Action = { do: "set"; figure: Figure; key: string } | { do: "undo" } | { do: "redo" };
function reduce(h: History, a: Action): History {
  if (a.do === "undo") {
    const now = h.past.at(-1);
    return now ? { past: h.past.slice(0, -1), now, next: [h.now, ...h.next], key: "" } : h;
  }
  if (a.do === "redo") {
    const [now, ...next] = h.next;
    return now ? { past: [...h.past, h.now], now, next, key: "" } : h;
  }
  if (a.figure === h.now) return h;
  // Edits sharing a key (one drag, one field being typed in) are one step.
  const same = a.key !== "" && a.key === h.key;
  return {
    past: same ? h.past : [...h.past, h.now].slice(-100),
    now: a.figure,
    next: [],
    key: a.key,
  };
}

/* ---- a tile's picture ------------------------------------------------ */
function Thumb({ make }: { make: Tile["make"] }) {
  const svg = useMemo(() => {
    const b = readBlock(
      { ...make, id: "t", x: 0, y: 0, from: { x: 6, y: 40 }, to: { x: 114, y: 20 } },
      "t"
    ) as Block;
    const [w, h] = make.kind === "arrow" ? [120, 60] : [b.w, b.h];
    // Packets only exist while moving, so show them parked.
    const dots =
      b.kind === "arrow" && b.flow
        ? '<g fill="#fff"><circle cx="35" cy="34.6" r="4"/><circle cx="60" cy="30" r="4"/><circle cx="85" cy="25.4" r="4"/></g>'
        : "";
    return `<svg viewBox="-6 -6 ${w + 12} ${h + 12}" aria-hidden="true">${renderBlocks({ ...EMPTY, blocks: [b] })}${dots}</svg>`;
  }, [make]);
  return (
    // biome-ignore lint/security/noDangerouslySetInnerHtml: figure.ts output, every string escaped
    <span className="fb-thumb fig--still" dangerouslySetInnerHTML={{ __html: svg }} />
  );
}
function TemplateThumb({ figure }: { figure: Figure }) {
  const svg = useMemo(
    () => renderSvg(figure).replace('role="img"', 'aria-hidden="true"'),
    [figure]
  );
  return (
    // biome-ignore lint/security/noDangerouslySetInnerHtml: figure.ts output, every string escaped
    <span className="fb-thumb fig--still" dangerouslySetInnerHTML={{ __html: svg }} />
  );
}

/** The library, narrowed to tiles whose name or description has every word. */
const search = (q: string) => {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return LIBRARY.map((g) => ({
    ...g,
    tiles: g.tiles.filter((t) =>
      words.every((w) => `${t.name} ${t.hint} ${g.name}`.toLowerCase().includes(w))
    ),
  })).filter((g) => g.tiles.length);
};

/* ---- the builder ------------------------------------------------------ */
type Gesture =
  | {
      kind: "move";
      from: Point;
      ids: string[];
      start: Figure;
      box: Box | null;
      moved: boolean;
      key: string;
    }
  | { kind: "size"; from: Point; block: Block; hx: number; hy: number; key: string }
  | { kind: "marquee"; from: Point; to: Point }
  | { kind: "link"; from: string; to: Point }
  | { kind: "end"; id: string; which: "from" | "to"; key: string }
  | { kind: "height"; from: Point; start: number; key: string };

const HANDLES = [-1, 0, 1]
  .flatMap((hy) => [-1, 0, 1].map((hx) => ({ hx, hy })))
  .filter((h) => h.hx || h.hy);
const CURSOR = (hx: number, hy: number) =>
  !hx ? "ns-resize" : !hy ? "ew-resize" : hx === hy ? "nwse-resize" : "nesw-resize";
const grid = (n: number, fine: boolean) => (fine ? Math.round(n) : Math.round(n / 10) * 10);
let gestures = 0;

/** For driving the canvas from outside (see agent-tools.ts). */
export type BuilderHandle = {
  figure: () => Figure;
  /** Shows sharing a `key` are one step to undo. */
  show: (f: Figure, key?: string) => void;
};

type Props = {
  ref?: Ref<BuilderHandle>;
  initial: Figure | null;
  /** `initial` is new work, not something already safe in the post. */
  unsaved?: boolean;
  /** Has it been changed already, in another window? Then closing asks first. */
  touched?: boolean;
  /** Existing images for this post, and how to add one. */
  images: string[];
  onUpload: (file: File) => Promise<string | null>;
  /** Every change, as it happens. */
  onChange?: (f: Figure) => void;
  onDone: (f: Figure) => void;
  onClose: () => void;
};

export function FigureBuilder({
  ref,
  initial,
  unsaved = false,
  touched = false,
  images,
  onUpload,
  onChange,
  onDone,
  onClose,
}: Props) {
  const [h, dispatch] = useReducer(reduce, { past: [], now: initial ?? EMPTY, next: [], key: "" });
  const figure = h.now;
  const [selected, setSelected] = useState<string[]>([]);
  const [gesture, setGesture] = useState<Gesture | null>(null);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [ghost, setGhost] = useState<{ tile: Tile; x: number; y: number; over: boolean } | null>(
    null
  );
  const [time, setTime] = useState<number | null>(null);
  const [playing, setPlaying] = useState(0);
  const [dropping, setDropping] = useState(false);
  const [find, setFind] = useState("");
  const found = useMemo(() => search(find), [find]);
  const dialog = useRef<HTMLDialogElement>(null);
  const overlay = useRef<SVGSVGElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  /** Where an uploaded image goes: onto this block, or a new one at a point. */
  const pickFor = useRef<string | null>(null);

  const picked = figure.blocks.filter((b) => selected.includes(b.id));
  const only = picked.length === 1 ? (picked[0] as Block) : null;
  const dirty = unsaved || touched || h.past.length > 0;

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  const change = useCallback((next: Figure, key = "") => {
    dispatch({ do: "set", figure: next, key });
    setPlaying(0);
  }, []);
  useEffect(() => {
    onChange?.(figure);
  }, [figure, onChange]);
  useImperativeHandle(
    ref,
    () => ({
      figure: () => figure,
      show: (f, key) => {
        change(f, key);
        setSelected((s) => s.filter((id) => f.blocks.some((b) => b.id === id)));
        setTime(null);
      },
    }),
    [figure, change]
  );
  const add = (b: Block, f = figure) => {
    change(insert(f, b));
    setSelected([b.id]);
    setTime(null);
  };

  /* ---- playing ---- */
  useEffect(() => {
    if (!playing) return;
    // Loops keep going, so hold the end for a couple of rounds before stopping.
    const endAt = totalTime(figure) + 5;
    const t0 = performance.now();
    let raf = 0;
    const tick = () => {
      const t = (performance.now() - t0) / 1000;
      if (t > endAt) {
        setPlaying(0);
        setTime(null);
        return;
      }
      setTime(Math.min(t, Math.max(3, Math.ceil(totalTime(figure) + 0.5))));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, figure]);
  const stop = () => {
    setPlaying(0);
    setTime(null);
  };

  /* ---- pointer on the canvas ---- */
  const at = (e: { clientX: number; clientY: number }): Point => {
    const m = overlay.current?.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };
  const begin = (e: PointerEvent, g: Gesture) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    overlay.current?.setPointerCapture(e.pointerId);
    overlay.current?.focus({ preventScroll: true });
    if (time !== null) stop();
    setGesture(g);
  };
  const key = (what: string) => `${what}-${++gestures}`;

  const onBlockDown = (e: PointerEvent, b: Block) => {
    if (e.shiftKey) {
      e.stopPropagation();
      setSelected((s) => (s.includes(b.id) ? s.filter((x) => x !== b.id) : [...s, b.id]));
      return;
    }
    const chosen = selected.includes(b.id) ? selected : [b.id];
    setSelected(chosen);
    // A boundary brings along what's in it.
    const ids = withContents(figure, chosen);
    begin(e, {
      kind: "move",
      from: at(e),
      ids,
      start: figure,
      box: boundsOf(figure, ids),
      moved: false,
      key: key("move"),
    });
  };

  const onMove = (e: PointerEvent) => {
    const g = gesture;
    if (!g) return;
    const p = at(e);
    if (g.kind === "move") {
      const dx = p.x - g.from.x;
      const dy = p.y - g.from.y;
      if (!g.moved && Math.hypot(dx, dy) < 3) return;
      if (!g.moved) setGesture({ ...g, moved: true });
      let to = { x: dx, y: dy };
      if (g.box && !e.altKey) {
        const others = g.start.blocks.filter((b) => b.kind !== "arrow" && !g.ids.includes(b.id));
        const s = snapMove({ ...g.box, x: g.box.x + dx, y: g.box.y + dy }, others, figure);
        to = { x: s.x - g.box.x, y: s.y - g.box.y };
        setGuides(s.guides);
      } else if (!g.box) to = { x: grid(dx, e.altKey), y: grid(dy, e.altKey) };
      else to = { x: Math.round(dx), y: Math.round(dy) };
      change(moveBy(g.start, g.ids, to.x, to.y), g.key);
    } else if (g.kind === "size") {
      const b = g.block;
      const fine = e.altKey;
      let w = b.w;
      let ht = b.h;
      if (g.hx)
        w = Math.max(
          20,
          g.hx > 0
            ? grid(b.x + b.w + p.x - g.from.x, fine) - b.x
            : b.x + b.w - grid(b.x + p.x - g.from.x, fine)
        );
      if (g.hy)
        ht = Math.max(
          20,
          g.hy > 0
            ? grid(b.y + b.h + p.y - g.from.y, fine) - b.y
            : b.y + b.h - grid(b.y + p.y - g.from.y, fine)
        );
      if (e.shiftKey && g.hx && g.hy) ht = Math.round((w * b.h) / b.w);
      change(
        patch(figure, b.id, {
          w,
          h: ht,
          x: g.hx < 0 ? b.x + b.w - w : b.x,
          y: g.hy < 0 ? b.y + b.h - ht : b.y,
        }),
        g.key
      );
    } else if (g.kind === "marquee") {
      setGesture({ ...g, to: p });
      const box = {
        x: Math.min(g.from.x, p.x),
        y: Math.min(g.from.y, p.y),
        w: Math.abs(p.x - g.from.x),
        h: Math.abs(p.y - g.from.y),
      };
      setSelected(
        figure.blocks
          .filter((b) => {
            // A boundary has to be surrounded, or you could never select inside it.
            if (b.kind === "group")
              return (
                b.x >= box.x &&
                b.x + b.w <= box.x + box.w &&
                b.y >= box.y &&
                b.y + b.h <= box.y + box.h
              );
            if (b.kind !== "arrow")
              return (
                b.x < box.x + box.w && b.x + b.w > box.x && b.y < box.y + box.h && b.y + b.h > box.y
              );
            const s = arrowShape(figure, b);
            return (
              s &&
              [s.start, s.end].every(
                (q) => q.x >= box.x && q.x <= box.x + box.w && q.y >= box.y && q.y <= box.y + box.h
              )
            );
          })
          .map((b) => b.id)
      );
    } else if (g.kind === "link") setGesture({ ...g, to: p });
    else if (g.kind === "end") {
      const over = hit(figure, p);
      change(
        patch(figure, g.id, {
          [g.which]: over ? over.id : { x: grid(p.x, e.altKey), y: grid(p.y, e.altKey) },
        } as Partial<Block>),
        g.key
      );
    } else if (g.kind === "height")
      change(
        {
          ...figure,
          height: Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, grid(g.start + p.y - g.from.y, false))),
        },
        g.key
      );
  };

  const onUp = (e: PointerEvent) => {
    const g = gesture;
    if (g?.kind === "link") {
      const p = at(e);
      const over = hit(figure, p);
      const from = figure.blocks.find((b) => b.id === g.from);
      const far =
        from &&
        Math.hypot(p.x - from.x - from.w / 2, p.y - from.y - from.h / 2) >
          Math.max(from.w, from.h) / 2 + 20;
      if (from && over?.id !== g.from && (over || far)) {
        const id = freshId(figure.blocks, "arrow");
        const straight =
          over &&
          (Math.abs(over.x + over.w / 2 - from.x - from.w / 2) < 6 ||
            Math.abs(over.y + over.h / 2 - from.y - from.h / 2) < 6);
        add(
          readBlock(
            {
              kind: "arrow",
              id,
              from: g.from,
              to: over ? over.id : { x: grid(p.x, false), y: grid(p.y, false) },
              color: "color" in from ? from.color : "cyan",
              // Keep to the style of the last arrow drawn, if there is one.
              route:
                figure.blocks.filter((b): b is Arrow => b.kind === "arrow").at(-1)?.route ??
                (over && !straight ? "curve" : "straight"),
              // It sets off as the block it leaves has arrived.
              delay: from.in === "none" ? 0 : Math.round((from.delay + from.dur) * 10) / 10,
            },
            id
          ) as Arrow
        );
      }
    }
    setGesture(null);
    setGuides([]);
  };

  /* ---- dragging a tile in ---- */
  const onTileDown = (e: PointerEvent<HTMLButtonElement>, tile: Tile) => {
    if (e.button !== 0) return;
    e.preventDefault(); // no text selection or native drag
    const from = { x: e.clientX, y: e.clientY };
    let dragging = false;
    const over = (m: globalThis.PointerEvent) => {
      const r = overlay.current?.getBoundingClientRect();
      return (
        !!r &&
        m.clientX >= r.left &&
        m.clientX <= r.right &&
        m.clientY >= r.top &&
        m.clientY <= r.bottom
      );
    };
    const move = (m: globalThis.PointerEvent) => {
      if (!dragging && Math.hypot(m.clientX - from.x, m.clientY - from.y) < 5) return;
      dragging = true;
      setGhost({ tile, x: m.clientX, y: m.clientY, over: over(m) });
    };
    const end = (m: globalThis.PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      setGhost(null);
      if (m.type === "pointercancel") return;
      if (dragging && over(m)) add(place(tile.make, at(m), figure));
      else if (!dragging) addCentred(tile);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };
  /** Clicked rather than dragged: the middle, stepping along if that's taken. */
  const addCentred = (tile: Tile) => {
    const step = (figure.blocks.length % 6) * 20;
    add(place(tile.make, { x: figure.width / 2 + step, y: figure.height / 2 + step }, figure));
  };

  /* ---- images ---- */
  const addImage = async (file: File | undefined, point?: Point) => {
    if (!file) return;
    const src = await onUpload(file);
    if (!src) return;
    if (pickFor.current) change(patch(figure, pickFor.current, { src } as Partial<Block>));
    else
      add(
        place(
          { kind: "image", w: 240, h: 160, color: "dim", src },
          point ?? { x: figure.width / 2, y: figure.height / 2 },
          figure
        )
      );
    pickFor.current = null;
  };
  const onFileDrop = (e: DragEvent) => {
    e.preventDefault();
    setDropping(false);
    pickFor.current = null;
    addImage(
      [...e.dataTransfer.files].find((f) => f.type.startsWith("image/")),
      at(e)
    );
  };

  /* ---- keyboard ---- */
  const done = () => figure.blocks.length && onDone(figure);
  const close = () => {
    if (!dirty || window.confirm("Close without saving this figure?")) onClose();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === "s") {
      // The page underneath would save the post without the figure.
      e.preventDefault();
      e.stopPropagation();
      e.nativeEvent.stopImmediatePropagation();
      done();
      return;
    }
    if ((e.target as HTMLElement).closest("input, textarea, select")) return;
    const k = e.key.toLowerCase();
    if (mod && k === "z") {
      e.preventDefault();
      dispatch({ do: e.shiftKey ? "redo" : "undo" });
      stop();
    } else if (mod && k === "y") {
      e.preventDefault();
      dispatch({ do: "redo" });
    } else if (mod && k === "a") {
      e.preventDefault();
      setSelected(figure.blocks.map((b) => b.id));
    } else if (mod && k === "d" && selected.length) {
      e.preventDefault();
      copy();
    } else if (mod && k === "g" && selected.length) {
      e.preventDefault();
      group();
    } else if ((k === "delete" || k === "backspace") && selected.length) {
      e.preventDefault();
      drop();
    } else if (k.startsWith("arrow") && selected.length) {
      e.preventDefault();
      const by = e.shiftKey ? 10 : 1;
      const dx = k === "arrowleft" ? -by : k === "arrowright" ? by : 0;
      const dy = k === "arrowup" ? -by : k === "arrowdown" ? by : 0;
      change(moveBy(figure, withContents(figure, selected), dx, dy), `nudge-${selected.join()}`);
    } else if (k === " " && !(e.target as HTMLElement).closest("button")) {
      e.preventDefault();
      if (playing) stop();
      else play();
    }
  };
  const copy = () => {
    const d = duplicate(figure, withContents(figure, selected));
    change(d.figure);
    setSelected(d.ids);
  };
  const group = () => {
    const g = wrapInGroup(figure, selected);
    if (!g) return;
    change(g.figure);
    setSelected([g.id]);
    focusMain();
  };
  const drop = () => {
    change(remove(figure, selected));
    setSelected([]);
  };
  const play = () => {
    setTime(0);
    setPlaying((n) => n + 1);
  };
  const focusMain = () =>
    requestAnimationFrame(() => {
      const el = dialog.current?.querySelector<HTMLInputElement>("[data-main]");
      el?.focus();
      el?.select();
    });

  const svg = useMemo(
    () => renderSvg(figure).replace('role="img"', 'aria-hidden="true"'),
    [figure]
  );
  const mode = playing ? "fig--playing" : time === null ? "fig--still" : "fig--scrub";
  const linkFrom =
    gesture?.kind === "link" ? figure.blocks.find((b) => b.id === gesture.from) : null;
  const linkOver = gesture?.kind === "link" ? hit(figure, gesture.to) : null;

  return (
    <dialog
      ref={dialog}
      className="fb"
      aria-label="Figure builder"
      onKeyDown={onKeyDown}
      onCancel={(e) => {
        // Escape: let go of things first, close last.
        e.preventDefault();
        if (selected.length) setSelected([]);
        else close();
      }}
    >
      <header className="fb__top">
        <h2>Figure builder</h2>
        <button
          type="button"
          className="ed__btn"
          disabled={!h.past.length}
          onClick={() => dispatch({ do: "undo" })}
        >
          ↶ Undo
        </button>
        <button
          type="button"
          className="ed__btn"
          disabled={!h.next.length}
          onClick={() => dispatch({ do: "redo" })}
        >
          ↷ Redo
        </button>
        <span className="fb__sep" />
        <button type="button" className="ed__btn" disabled={!selected.length} onClick={copy}>
          Duplicate
        </button>
        <button
          type="button"
          className="ed__btn"
          disabled={!boundsOf(figure, selected)}
          title="Draw a boundary round the selection (Cmd/Ctrl+G)"
          onClick={group}
        >
          ⬚ Group
        </button>
        <button
          type="button"
          className="ed__btn"
          disabled={!selected.length}
          onClick={() => change(reorder(figure, selected, "front"))}
        >
          To front
        </button>
        <button
          type="button"
          className="ed__btn"
          disabled={!selected.length}
          onClick={() => change(reorder(figure, selected, "back"))}
        >
          To back
        </button>
        <button
          type="button"
          className="ed__btn ed__btn--danger"
          disabled={!selected.length}
          onClick={drop}
        >
          Delete
        </button>
        <span className="ed__spacer" />
        <button type="button" className="ed__btn" onClick={close}>
          Cancel
        </button>
        <button
          type="button"
          className="ed__btn ed__btn--primary"
          disabled={!figure.blocks.length}
          onClick={done}
        >
          {initial && !unsaved ? "Update figure" : "Insert in post"}
        </button>
      </header>

      <aside className="fb__lib" aria-label="Blocks">
        <input
          type="text"
          className="fb__find"
          placeholder="Find a block: queue, vpc, llm…"
          aria-label="Find a block"
          value={find}
          onChange={(e) => setFind(e.target.value)}
          onKeyDown={(e) => {
            const first = found[0]?.tiles[0];
            if (e.key === "Enter" && find.trim() && first) addCentred(first);
            if (e.key === "Escape" && find) {
              e.preventDefault();
              setFind("");
            }
          }}
        />
        <p className="fb-hint">
          {found.length
            ? "Drag a block onto the canvas, or click to add it."
            : "Nothing by that name. Try a Server and rename it."}
        </p>
        {found.map((g) => (
          <section key={g.name}>
            <h3>{g.name}</h3>
            <div className="fb-tiles">
              {g.tiles.map((t) => (
                <button
                  key={t.name}
                  type="button"
                  className="fb-tile"
                  title={t.hint}
                  onPointerDown={(e) => onTileDown(e, t)}
                  // Enter and Space arrive as a click with no pointer behind it.
                  onClick={(e) => e.detail === 0 && addCentred(t)}
                >
                  <Thumb make={t.make} />
                  {t.name}
                </button>
              ))}
            </div>
          </section>
        ))}
        <section>
          <h3>Templates</h3>
          <p className="fb-hint">Replaces what’s on the canvas. Undo brings it back.</p>
          <Templates
            onPick={(f) => {
              change(f);
              setSelected([]);
            }}
          />
        </section>
      </aside>

      <div className="fb__stage" data-drop={dropping || ghost?.over}>
        <div
          className="fb__canvas"
          onDragOver={(e) => {
            e.preventDefault();
            setDropping(true);
          }}
          onDragLeave={() => setDropping(false)}
          onDrop={onFileDrop}
        >
          <div className={`fig fig--${figure.background}`}>
            <div
              key={playing}
              className={`fig__scroll ${mode}`}
              style={
                mode === "fig--scrub"
                  ? ({ "--fig-t": `${time}s` } as React.CSSProperties)
                  : undefined
              }
              // biome-ignore lint/security/noDangerouslySetInnerHtml: figure.ts output, every string escaped
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          </div>
          <svg
            ref={overlay}
            className="fb__over"
            viewBox={`0 0 ${figure.width} ${figure.height}`}
            role="application"
            aria-label="Canvas"
            tabIndex={0}
            data-hide={!!playing}
            onPointerDown={(e) => {
              if (!e.shiftKey) setSelected([]);
              const p = at(e);
              begin(e, { kind: "marquee", from: p, to: p });
            }}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          >
            {figure.blocks.map((b) => {
              const on = selected.includes(b.id);
              if (b.kind === "arrow") {
                const s = arrowShape(figure, b);
                return s ? (
                  <path
                    key={b.id}
                    d={s.d}
                    className="fb-hit fb-hit--line"
                    data-on={on}
                    onPointerDown={(e) => onBlockDown(e, b)}
                    onDoubleClick={focusMain}
                  />
                ) : null;
              }
              if (b.kind === "group") {
                // Only its outline and title: the middle is for what's in it.
                const t = groupTitle(b);
                const props = {
                  "data-on": on,
                  "data-over": linkOver?.id === b.id && linkOver.id !== linkFrom?.id,
                  onPointerDown: (e: PointerEvent) => onBlockDown(e, b),
                  onDoubleClick: focusMain,
                };
                return (
                  <g key={b.id}>
                    <rect
                      x={b.x}
                      y={b.y}
                      width={b.w}
                      height={b.h}
                      rx={10}
                      className="fb-hit fb-hit--line"
                      {...props}
                    />
                    <rect x={t.x} y={t.y} width={t.w} height={t.h} className="fb-hit" {...props} />
                  </g>
                );
              }
              return (
                <rect
                  key={b.id}
                  x={b.x}
                  y={b.y}
                  width={b.w}
                  height={b.h}
                  className="fb-hit"
                  data-on={on}
                  data-over={linkOver?.id === b.id && linkOver.id !== linkFrom?.id}
                  onPointerDown={(e) => onBlockDown(e, b)}
                  onDoubleClick={focusMain}
                />
              );
            })}
            {guides.map((g) => (
              <path
                key={`${g.axis}${g.at}`}
                className="fb-guide"
                d={g.axis === "x" ? `M${g.at} 0V${figure.height}` : `M0 ${g.at}H${figure.width}`}
              />
            ))}
            {gesture?.kind === "marquee" ? (
              <rect
                className="fb-marquee"
                x={Math.min(gesture.from.x, gesture.to.x)}
                y={Math.min(gesture.from.y, gesture.to.y)}
                width={Math.abs(gesture.to.x - gesture.from.x)}
                height={Math.abs(gesture.to.y - gesture.from.y)}
              />
            ) : null}
            {linkFrom && gesture?.kind === "link" ? (
              <path
                className="fb-link"
                d={`M${linkFrom.x + linkFrom.w / 2} ${linkFrom.y + linkFrom.h / 2}L${gesture.to.x} ${gesture.to.y}`}
              />
            ) : null}
            {only &&
            only.kind !== "arrow" &&
            gesture?.kind !== "link" &&
            !(gesture?.kind === "move" && gesture.moved) ? (
              <>
                {HANDLES.map(({ hx, hy }) => (
                  <rect
                    key={`${hx}${hy}`}
                    className="fb-handle"
                    style={{ cursor: CURSOR(hx, hy) }}
                    x={only.x + (only.w * (hx + 1)) / 2 - 4}
                    y={only.y + (only.h * (hy + 1)) / 2 - 4}
                    width={8}
                    height={8}
                    onPointerDown={(e) =>
                      begin(e, { kind: "size", from: at(e), block: only, hx, hy, key: key("size") })
                    }
                  />
                ))}
                {[
                  [only.w / 2, -18],
                  [only.w / 2, only.h + 18],
                  [-18, only.h / 2],
                  [only.w + 18, only.h / 2],
                ].map(([dx = 0, dy = 0]) => (
                  <circle
                    key={`${dx},${dy}`}
                    className="fb-port"
                    cx={only.x + dx}
                    cy={only.y + dy}
                    r={6}
                    onPointerDown={(e) => begin(e, { kind: "link", from: only.id, to: at(e) })}
                  >
                    <title>Drag to another block to connect them</title>
                  </circle>
                ))}
              </>
            ) : null}
            {only?.kind === "arrow"
              ? (["from", "to"] as const).map((which) => {
                  const s = arrowShape(figure, only);
                  const e0 = only[which];
                  const p = s
                    ? which === "from"
                      ? s.start
                      : s.end
                    : typeof e0 === "string"
                      ? null
                      : e0;
                  return p ? (
                    <circle
                      key={which}
                      className="fb-port"
                      cx={p.x}
                      cy={p.y}
                      r={7}
                      onPointerDown={(e) =>
                        begin(e, { kind: "end", id: only.id, which, key: key("end") })
                      }
                    />
                  ) : null;
                })
              : null}
          </svg>
          {figure.blocks.length ? null : (
            <div className="fb__empty">
              <p>Drag a block here, or start from a template</p>
              <Templates onPick={(f) => change(f)} />
            </div>
          )}
          <div
            className="fb__height"
            title="Drag to change the figure’s height"
            onPointerDown={(e) =>
              begin(e, { kind: "height", from: at(e), start: figure.height, key: key("height") })
            }
          />
        </div>
      </div>

      <aside className="fb__inspect" aria-label="Properties">
        <Inspector
          figure={figure}
          block={only}
          many={picked.length}
          onAlign={(how) => change(align(figure, selected, how))}
          onSpread={(axis) => change(distribute(figure, selected, axis))}
          onGroup={group}
          images={images}
          onFigure={(p, k) => change({ ...figure, ...p }, k)}
          onBlock={(p, k) => only && change(patch(figure, only.id, p), k)}
          onUpload={() => {
            pickFor.current = only?.id ?? null;
            picker.current?.click();
          }}
        />
        <input
          ref={picker}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            addImage(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </aside>

      <Timeline
        figure={figure}
        selected={selected}
        time={time}
        playing={!!playing}
        onPlay={play}
        onStop={stop}
        onSeek={(t) => {
          setPlaying(0);
          setTime(t);
        }}
        onSelect={(id) => setSelected([id])}
        onTiming={(id, p, k) => change(patch(figure, id, p), k)}
        onSequence={() => {
          change(sequence(figure));
          play();
        }}
      />

      {ghost ? (
        <div className="fb__ghost" data-over={ghost.over} style={{ left: ghost.x, top: ghost.y }}>
          <Thumb make={ghost.tile.make} />
        </div>
      ) : null}
    </dialog>
  );
}

function Templates({ onPick }: { onPick: (f: Figure) => void }) {
  return (
    <div className="fb-tiles">
      {TEMPLATES.map((t) => (
        <button
          key={t.name}
          type="button"
          className="fb-tile"
          title={t.hint}
          onClick={() => onPick(t.figure)}
        >
          <TemplateThumb figure={t.figure} />
          {t.name}
        </button>
      ))}
    </div>
  );
}
