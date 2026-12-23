"use client";

import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useFocusTrap } from "../hooks/useFocusTrap";
import { cn } from "../lib/cn";
import { useWindows } from "./WindowManager";

type Props = {
  id: string;
  title: string;
  icon?: string;
  children: ReactNode;
  /** Trap focus + set aria-modal. Use for dialogs; leave off for panels. */
  modal?: boolean;
  initial?: { x: number; y: number };
  width?: number;
  height?: number;
  className?: string;
};

const STEP = 16;

/** Where a window is docked: filling the desktop, or one half of it. */
type Dock = "max" | "left" | "right";
/** A half narrower than this isn't worth having. */
const MIN_HALF = 260;
const DOCKED: Record<Dock, CSSProperties> = {
  max: { inset: 0, width: "auto", height: "auto" },
  left: { left: 0, top: 0, width: "50%", height: "100%" },
  right: { left: "50%", top: 0, width: "50%", height: "100%" },
};

/** The dock a pointer is asking for: pushed against the desktop's top, left or
 *  right edge. The top needs a firmer push, since a titlebar lives up there. */
function dockAt(surface: DOMRect, x: number, y: number): Dock | null {
  if (y <= surface.top + 4) return "max";
  if (surface.width < MIN_HALF * 2) return null;
  if (x <= surface.left + 12) return "left";
  if (x >= surface.right - 12) return "right";
  return null;
}

const COARSE_QUERY = "(hover: none), (pointer: coarse)";
/** No real pointer to drag a titlebar with, and not enough screen to make a
 *  windowed/maximised distinction meaningful — windows are just full-screen. */
function useCoarsePointer() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(COARSE_QUERY);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(COARSE_QUERY).matches,
    () => false
  );
}

export function Window({
  id,
  title,
  icon,
  children,
  modal = false,
  initial,
  width = 460,
  height = 380,
  className,
}: Props) {
  const { isOpen, close, focus, toggleMinimize, zIndexOf, focusedId, stack } = useWindows();
  const ref = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const labelId = useId();
  const touch = useCoarsePointer();

  const cascade = Math.max(0, zIndexOf(id)) * 26;
  const [pos, setPos] = useState(() => initial ?? { x: 120 + cascade, y: 90 + cascade });
  const meta = stack.find((w) => w.id === id);
  const [dock, setDock] = useState<Dock | null>(meta?.maximized ? "max" : null);
  // Opened again: fill the desktop if that was asked for, and go back to a
  // window if it only filled it last time because it was asked to.
  const [launched, setLaunched] = useState({ at: meta?.launch, filled: !!meta?.maximized });
  if (meta && meta.launch !== launched.at) {
    setLaunched({ at: meta.launch, filled: !!meta.maximized });
    if (meta.maximized) setDock("max");
    else if (launched.filled && dock === "max") setDock(null);
  }
  /** The dock the window would take if it were dropped now. */
  const [offer, setOffer] = useState<Dock | null>(null);
  const maximized = dock === "max";
  const drag = useRef<{ dx: number; dy: number; fromX: number; fromY: number } | null>(null);

  const open = isOpen(id);
  const minimized = meta?.minimized ?? false;
  const focused = focusedId === id;
  const fullScreen = maximized || touch;

  const toggleMaximize = useCallback(() => {
    setDock((d) => (d === "max" ? null : "max"));
    focus(id);
  }, [focus, id]);

  useFocusTrap(ref, open && !minimized && modal);

  // Non-modal panels don't trap focus, but a window the visitor just opened
  // should still receive it — otherwise a keyboard user has to tab past every
  // remaining desktop icon to reach the content they asked for, and closing a
  // window drops focus to <body>. Modal windows are left to the trap, which
  // does both. The window open on first render is skipped: nothing should
  // steal focus on page load.
  const restoreTo = useRef<HTMLElement | null>(null);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      // A window open on first render has no opener to give focus back to on
      // close. Fall back to the nearest focusable ancestor — the screen's
      // content region, which sits just before the icons in tab order.
      if (open) restoreTo.current = ref.current?.closest<HTMLElement>('[tabindex="0"]') ?? null;
      return;
    }
    if (modal) return;
    if (open) {
      restoreTo.current = document.activeElement as HTMLElement | null;
      titleRef.current?.focus();
    } else {
      restoreTo.current?.focus?.();
      restoreTo.current = null;
    }
  }, [open, modal]);

  // Clamp against the real desktop surface (the window's positioned
  // ancestor), not the browser viewport — on a narrow/mobile screen the CRT
  // screen is much smaller than the window, so viewport-based clamping let
  // windows get dragged (or open) partly off the surface and clipped. Keeps
  // the whole (width/height-capped) window inside the surface whenever it
  // fits, rather than only guaranteeing a sliver stays visible.
  const clampToViewport = useCallback(
    (x: number, y: number) => {
      const bounds = ref.current?.offsetParent as HTMLElement | null;
      const boundsW = bounds?.clientWidth ?? window.innerWidth;
      const boundsH = bounds?.clientHeight ?? window.innerHeight;
      const effW = Math.min(width, boundsW);
      const effH = Math.min(height, boundsH);
      const maxX = Math.max(0, boundsW - effW);
      const maxY = Math.max(0, boundsH - effH);
      return {
        x: Math.min(Math.max(x, 0), maxX),
        y: Math.min(Math.max(y, 0), maxY),
      };
    },
    [width, height]
  );

  // Correct the position whenever the window opens: it always exists in the
  // tree (this component just renders null while closed), so a mount-only
  // effect would run once before `ref` is ever attached and never again. An
  // initial position sized for a wide desktop can start partly off-surface
  // on a small screen — this pulls it back in bounds each time it's shown.
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-clamp on open, not on every position change
  useEffect(() => {
    if (!open || !ref.current) return;
    setPos((p) => clampToViewport(p.x, p.y));
    // The desktop itself changes size (leaving full screen, a browser resize):
    // never leave a window stranded outside it.
    const surface = ref.current.offsetParent;
    if (!surface) return;
    const resized = new ResizeObserver(() => setPos((p) => clampToViewport(p.x, p.y)));
    resized.observe(surface);
    return () => resized.disconnect();
  }, [open]);

  const onTitlePointerDown = (e: ReactPointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    focus(id);
    if (touch || e.button !== 0) return;
    drag.current = {
      dx: e.clientX - pos.x,
      dy: e.clientY - pos.y,
      fromX: e.clientX,
      fromY: e.clientY,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onTitlePointerMove = (e: ReactPointerEvent) => {
    const d = drag.current;
    const surface = ref.current?.offsetParent?.getBoundingClientRect();
    if (!d || !surface) return;
    if (dock) {
      // Pulling a docked window off: back to its own size, still under the
      // pointer at the same point along the titlebar.
      if (Math.hypot(e.clientX - d.fromX, e.clientY - d.fromY) < 8) return;
      const box = ref.current?.getBoundingClientRect();
      const along = box ? (d.fromX - box.left) / box.width : 0.5;
      d.dx = surface.left + along * Math.min(width, surface.width);
      d.dy = surface.top + 12;
      setDock(null);
    }
    setPos(clampToViewport(e.clientX - d.dx, e.clientY - d.dy));
    setOffer(dockAt(surface, e.clientX, e.clientY));
  };
  const onTitlePointerUp = (e: ReactPointerEvent) => {
    if (drag.current && offer && e.type === "pointerup") setDock(offer);
    drag.current = null;
    setOffer(null);
    (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
  };

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key === "Escape") {
      close(id);
      return;
    }
    if (e.target !== titleRef.current) return; // only when the titlebar itself is focused
    if (e.shiftKey && !touch) {
      const docks: Record<string, Dock | null> = {
        ArrowUp: "max",
        ArrowLeft: "left",
        ArrowRight: "right",
        ArrowDown: null,
      };
      const to = docks[e.key];
      if (to === undefined) return;
      e.preventDefault();
      const room = ref.current?.offsetParent?.clientWidth ?? 0;
      if (to === null || to === "max" || room >= MIN_HALF * 2) setDock(to);
      return;
    }
    if (dock) return;
    const moves: Record<string, [number, number]> = {
      ArrowUp: [0, -STEP],
      ArrowDown: [0, STEP],
      ArrowLeft: [-STEP, 0],
      ArrowRight: [STEP, 0],
    };
    const move = moves[e.key];
    if (move) {
      e.preventDefault();
      setPos((p) => clampToViewport(p.x + move[0], p.y + move[1]));
    }
  };

  if (!open) return null;

  const at = touch ? "max" : dock;
  const zIndex = 100 + zIndexOf(id);
  const style: CSSProperties = at
    ? { ...DOCKED[at], zIndex }
    : { left: pos.x, top: pos.y, width, height, zIndex };

  return (
    <>
      {offer ? (
        <div className="rd-snap" style={{ ...DOCKED[offer], zIndex }} aria-hidden="true" />
      ) : null}
      <div
        ref={ref}
        className={cn(
          "rd-window",
          focused && "rd-window--focused",
          fullScreen && "rd-window--max",
          dock && !maximized && !touch && "rd-window--half",
          className
        )}
        style={style}
        data-window-id={id}
        role="dialog"
        aria-modal={modal || undefined}
        aria-labelledby={labelId}
        hidden={minimized}
        onPointerDownCapture={() => focus(id)}
        onKeyDown={onKeyDown}
      >
        <div
          ref={titleRef}
          className="rd-window__titlebar"
          role="toolbar"
          onPointerDown={onTitlePointerDown}
          onPointerMove={onTitlePointerMove}
          onPointerUp={onTitlePointerUp}
          onPointerCancel={onTitlePointerUp}
          onDoubleClick={touch ? undefined : toggleMaximize}
          tabIndex={0}
          aria-label={`${title} — drag or use arrow keys to move, Shift and an arrow key to snap`}
        >
          <span className="rd-window__title" id={labelId}>
            {icon ? <span aria-hidden="true">{icon} </span> : null}
            {title}
          </span>
          <span className="rd-window__controls">
            <button
              type="button"
              className="rd-window__btn"
              onClick={() => toggleMinimize(id)}
              aria-label={`Minimise ${title}`}
            >
              <span className="rd-window__ico rd-window__ico--min" aria-hidden="true" />
            </button>
            {touch ? null : (
              <button
                type="button"
                className="rd-window__btn"
                data-window-max=""
                onClick={toggleMaximize}
                aria-pressed={maximized}
                aria-label={maximized ? `Restore ${title}` : `Maximise ${title}`}
              >
                <span
                  className={`rd-window__ico rd-window__ico--${maximized ? "restore" : "max"}`}
                  aria-hidden="true"
                />
              </button>
            )}
            <button
              type="button"
              className="rd-window__btn rd-window__btn--close"
              onClick={() => close(id)}
              aria-label={`Close ${title}`}
            >
              <span className="rd-window__ico rd-window__ico--close" aria-hidden="true" />
            </button>
          </span>
        </div>
        {/* The body scrolls, so it has to be focusable — otherwise a keyboard
          user can't scroll the content at all (WCAG 2.1.1). */}
        <div className="rd-window__body" tabIndex={0}>
          {children}
        </div>
      </div>
    </>
  );
}
