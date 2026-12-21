"use client";

import { useEffect, useRef } from "react";

/** Plays each figure when it is scrolled into view, stops its loops when it
 *  leaves, and adds a replay button. Put it inside the element that holds the
 *  posts; it follows whatever page is swapped in there. Figures are complete
 *  without it: this only decides *when* their CSS animation runs. */
export function FigurePlayer() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = ref.current?.parentElement;
    if (!root) return;
    const seen = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          (e.target as HTMLElement).dataset.fig = e.isIntersecting ? "play" : "wait";
        }
      },
      { threshold: 0.35 }
    );
    const adopt = () => {
      for (const fig of root.querySelectorAll<HTMLElement>(".fig:not([data-fig])")) {
        fig.dataset.fig = "wait";
        const b = document.createElement("button");
        b.type = "button";
        b.className = "fig__replay";
        b.textContent = "↻ Replay";
        b.addEventListener("click", () => {
          fig.dataset.fig = "reset";
          fig.getBoundingClientRect(); // restart: let "no animation" take effect first
          fig.dataset.fig = "play";
        });
        if (fig.querySelector(".fig-a")) fig.append(b);
        seen.observe(fig);
      }
    };
    adopt();
    const added = new MutationObserver(adopt);
    added.observe(root, { childList: true, subtree: true });
    return () => {
      added.disconnect();
      seen.disconnect();
    };
  }, []);

  return <span ref={ref} hidden />;
}
