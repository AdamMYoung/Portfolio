"use client";

import type { Block, Figure } from "@portfolio/blog/figure";
import { type PointerEvent, useRef } from "react";
import { nameOf, totalTime } from "@/lib/figure-ops";

type Props = {
  figure: Figure;
  selected: string[];
  /** The moment shown, in seconds; null when the finished figure is shown. */
  time: number | null;
  playing: boolean;
  onPlay: () => void;
  onStop: () => void;
  onSeek: (t: number) => void;
  onSelect: (id: string) => void;
  onTiming: (id: string, p: Partial<Block>, key: string) => void;
  onSequence: () => void;
};

const tenth = (n: number) => Math.round(n * 10) / 10;
let drags = 0;

/** When each block arrives. Bars drag along to change the start, and by their
 *  right edge to change how long it takes; the ruler scrubs. */
export function Timeline(p: Props) {
  const track = useRef<HTMLDivElement>(null);
  const span = Math.max(3, Math.ceil(totalTime(p.figure) + 0.5));
  const pct = (t: number) => `${(t / span) * 100}%`;
  const secondsAt = (clientX: number) => {
    const r = track.current?.getBoundingClientRect();
    return r ? Math.min(span, Math.max(0, ((clientX - r.left) / r.width) * span)) : 0;
  };

  const seek = (e: PointerEvent<HTMLElement>) => {
    if (e.type === "pointerdown") e.currentTarget.setPointerCapture(e.pointerId);
    else if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    p.onSeek(secondsAt(e.clientX));
  };

  const drag = (e: PointerEvent<HTMLElement>, b: Block, what: "delay" | "dur") => {
    e.stopPropagation();
    p.onSelect(b.id);
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const width = track.current?.getBoundingClientRect().width ?? 1;
    const from = e.clientX;
    // The scale is fixed for the drag, even if the figure gets longer.
    const perPx = span / width;
    const key = `time-${++drags}`;
    const move = (m: globalThis.PointerEvent) => {
      const by = (m.clientX - from) * perPx;
      p.onTiming(
        b.id,
        what === "delay"
          ? { delay: Math.max(0, tenth(b.delay + by)) }
          : { dur: Math.max(0.1, tenth(b.dur + by)) },
        key
      );
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  };

  return (
    <section className="fb-time" aria-label="Animation timeline">
      <div className="fb-time__bar">
        <button
          type="button"
          className="ed__btn ed__btn--primary"
          onClick={p.playing ? p.onStop : p.onPlay}
          disabled={!p.figure.blocks.length}
        >
          {p.playing ? "■ Stop" : "▶ Play"}
        </button>
        <button
          type="button"
          className="ed__btn"
          onClick={p.onSequence}
          disabled={p.figure.blocks.length < 2}
          title="Bring blocks in one after another, following the arrows"
        >
          ⇶ One after another
        </button>
        <span className="fb-hint">
          {p.time === null ? "Drag the bars to time each block" : `${p.time.toFixed(1)}s`}
        </span>
      </div>
      <div className="fb-time__rows">
        <div className="fb-time__row fb-time__row--ruler">
          <span />
          <div
            ref={track}
            className="fb-time__ruler"
            role="slider"
            tabIndex={0}
            aria-label="Show a moment"
            aria-valuemin={0}
            aria-valuemax={span}
            aria-valuenow={p.time ?? 0}
            onPointerDown={seek}
            onPointerMove={seek}
            onKeyDown={(e) => {
              const by = e.key === "ArrowRight" ? 0.1 : e.key === "ArrowLeft" ? -0.1 : 0;
              if (!by) return;
              e.preventDefault();
              e.stopPropagation();
              p.onSeek(Math.min(span, Math.max(0, (p.time ?? 0) + by)));
            }}
          >
            {Array.from({ length: span + 1 }, (_, s) => s)
              .filter((s) => s < span && (span <= 12 || s % Math.ceil(span / 10) === 0))
              .map((s) => (
                <i key={s} style={{ left: pct(s) }}>
                  {s}s
                </i>
              ))}
            {p.time === null ? null : <b style={{ left: pct(p.time) }} />}
          </div>
        </div>
        {p.figure.blocks.map((b) => (
          <div key={b.id} className="fb-time__row" data-on={p.selected.includes(b.id)}>
            <button type="button" onClick={() => p.onSelect(b.id)}>
              {nameOf(p.figure, b)}
            </button>
            <div className="fb-time__track">
              {b.in === "none" ? (
                <em>always there</em>
              ) : (
                <div
                  className="fb-time__clip"
                  title={`${b.delay}s, for ${b.dur}s`}
                  style={{
                    left: pct(b.delay),
                    width: pct(b.dur),
                    background: `var(--fig-${"series" in b ? (b.series[0]?.color ?? "cyan") : b.color})`,
                  }}
                  onPointerDown={(e) => drag(e, b, "delay")}
                >
                  <span onPointerDown={(e) => drag(e, b, "dur")} />
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
