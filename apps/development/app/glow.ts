import type { PointerEvent } from "react";

/** Cards that light up under the pointer and lean towards it. */
const CARDS = ".glow, .blog-card, .page--contact .blog-prose li";

/** Tells the card under the pointer where the pointer is, as custom properties;
 *  `glow` rules in globals.css do the rest. One listener for a whole page. */
export function trackPointer(e: PointerEvent) {
  if (e.pointerType !== "mouse") return;
  const card = (e.target as Element).closest<HTMLElement>(CARDS);
  if (!card) return;
  const box = card.getBoundingClientRect();
  const x = (e.clientX - box.left) / box.width;
  const y = (e.clientY - box.top) / box.height;
  card.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
  card.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
  card.style.setProperty("--lean-x", ((0.5 - y) * 2).toFixed(2));
  card.style.setProperty("--lean-y", ((x - 0.5) * 2).toFixed(2));
}
