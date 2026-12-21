"use client";

import { type RefObject, useLayoutEffect, useRef } from "react";

const TIMING: KeyframeAnimationOptions = {
  duration: 460,
  easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
};

/**
 * Plays the change into and out of full screen. The new layout is applied once,
 * straight away; then the monitor is moved back over where its screen used to
 * be and let go, using transforms alone (FLIP). Resizing it for real would lay
 * out and repaint the whole desktop on every frame.
 *
 * What's on the screen is scaled by the exact inverse, so text and windows hold
 * still at their normal size while the frame opens or closes around them.
 */
export function useFrameMorph(
  stage: RefObject<HTMLElement | null>,
  fullscreen: boolean,
  disabled: boolean
) {
  const shown = useRef(fullscreen);

  useLayoutEffect(() => {
    if (shown.current === fullscreen) return;
    shown.current = fullscreen;
    const el = stage.current;
    const monitor = el?.querySelector<HTMLElement>(".crt-monitor");
    const screen = el?.querySelector<HTMLElement>(".crt-screen");
    const content = el?.querySelector<HTMLElement>(".crt-screen__content");
    if (disabled || !el || !monitor || !screen || !content) return;

    // Where it was: put the old layout back for one measurement. An animation
    // still running from the last toggle counts, so a quick double toggle turns
    // round from where it has got to.
    el.dataset.fs = fullscreen ? "off" : "on";
    const from = screen.getBoundingClientRect();
    el.dataset.fs = fullscreen ? "on" : "off";
    for (const a of [...monitor.getAnimations(), ...content.getAnimations()])
      if (a.id === "frame-morph") a.cancel();
    const to = screen.getBoundingClientRect();
    const box = monitor.getBoundingClientRect();
    if (!from.width || !from.height || !to.width || !to.height) return;

    const sx = from.width / to.width;
    const sy = from.height / to.height;
    const mid = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    const [a, b, m] = [mid(from), mid(to), mid(box)];
    const x = a.x - m.x - sx * (b.x - m.x);
    const y = a.y - m.y - sy * (b.y - m.y);

    // `offset: 0` with no second keyframe: it ends on whatever the pointer's tilt says by then.
    const outer = monitor.animate(
      [{ offset: 0, transform: `translate(${x}px, ${y}px) scale(${sx}, ${sy})` }],
      TIMING
    );
    // 1 / a changing scale isn't a straight line, so it is sampled.
    const steps = 24;
    const inner = content.animate(
      Array.from({ length: steps + 1 }, (_, i) => {
        const t = i / steps;
        return {
          transformOrigin: "0 0",
          transform: `scale(${1 / (sx + (1 - sx) * t)}, ${1 / (sy + (1 - sy) * t)})`,
        };
      }),
      TIMING
    );
    outer.id = "frame-morph";
    inner.id = "frame-morph";
  }, [stage, fullscreen, disabled]);
}
