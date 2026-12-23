"use client";

import { PixelArt } from "@portfolio/games/pixel-art";
import { useEffect, useState } from "react";
import { findSecret } from "./secrets";
import { count } from "./shared/client";

/** Strokes it will put up with. */
const ENOUGH = 4;

/** A cat walks along the top of the taskbar. Stroke it and it sits down for a
 *  bit. With motion off it doesn't walk, it's just there. */
export default function DeskCat({ onGone }: { onGone: () => void }) {
  const [petted, setPetted] = useState(0);
  const [total, setTotal] = useState<number | null>(null);
  const [still] = useState(() => document.documentElement.dataset.motion === "off");

  useEffect(() => {
    if (!petted && !still) return; // the walk ends itself
    const t = setTimeout(onGone, petted ? 6000 : 15_000);
    return () => clearTimeout(t);
  }, [petted, still, onGone]);

  return (
    <button
      type="button"
      className={`desk-cat${petted ? " desk-cat--sat" : ""}${still ? " desk-cat--still" : ""}`}
      aria-label="Stroke the cat"
      onAnimationEnd={(e) => {
        if (e.animationName === "cat-walk") onGone();
      }}
      onClick={() => {
        setPetted((n) => n + 1);
        findSecret("cat");
        if (petted < ENOUGH) count("cat").then((n) => n && setTotal(n));
      }}
    >
      {petted || still ? (
        <PixelArt name="sit" />
      ) : (
        <>
          <PixelArt name="walk1" className="desk-cat__a" />
          <PixelArt name="walk2" className="desk-cat__b" />
        </>
      )}
      {petted ? (
        <span key={petted} className="desk-cat__purr">
          {petted > ENOUGH
            ? "that's enough"
            : `prrr ♥${total ? ` stroke no. ${total.toLocaleString("en-GB")}` : ""}`}
        </span>
      ) : null}
    </button>
  );
}
