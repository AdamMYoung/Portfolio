"use client";

import { type CSSProperties, useEffect, useRef, useSyncExternalStore } from "react";
import type { ArtName } from "./arcade/art.ts";
import type { Cartridge } from "./arcade/cartridge.ts";
import { CARTS, HIDDEN_CART } from "./arcade/carts.ts";
import { bestScores } from "./arcade/scores.ts";
import { currentCart, insertCart, onCart } from "./arcade/slot.ts";
import { PixelShell } from "./engine/PixelShell";
import { PixelArt } from "./PixelArt";

const LABEL: Record<string, ArtName> = {
  "peak-bagger": "mountain",
  "stall-keeper": "mug",
  patterns: "diary",
  "golden-hour": "camera",
  "blurdle-8": "puzzle",
  "night-drive": "car",
};
const artOf = (c: Cartridge): ArtName => LABEL[c.id] ?? "ghost";

/** The shelf of cartridges, and whichever one is in the machine. */
export default function Arcade({ unlocked = false }: { unlocked?: boolean }) {
  const slot = useSyncExternalStore(onCart, currentCart, () => null);
  const shelf = unlocked ? [...CARTS, HIDDEN_CART] : CARTS;
  const cart = shelf.find((c) => c.id === slot);
  const shelfRef = useRef<HTMLDivElement>(null);
  const came = useRef<string | null>(null);

  // Taking a cartridge out puts focus back on its label.
  useEffect(() => {
    if (cart) came.current = cart.id;
    else if (came.current)
      shelfRef.current?.querySelector<HTMLElement>(`[data-cart="${came.current}"]`)?.focus();
  }, [cart]);

  if (cart)
    return (
      <PixelShell
        key={cart.id}
        cart={cart}
        art={artOf(cart)}
        extra={
          <button type="button" className="rd-btn" onClick={() => insertCart(null)}>
            ◀ All games
          </button>
        }
      />
    );

  const scores = bestScores();
  return (
    <div ref={shelfRef} className="pg-shelf">
      <p className="pg-shelf__title">Pick a cartridge</p>
      <p className="pg-shelf__sub">One for each thing I've built. Blowing on them doesn't help.</p>
      <div className="pg-shelf__carts">
        {shelf.map((c) => (
          <button
            key={c.id}
            type="button"
            data-cart={c.id}
            className="pg-cart"
            style={{ "--cart-rgb": c.rgb } as CSSProperties}
            onClick={() => insertCart(c.id)}
          >
            <span className="pg-cart__label">
              <PixelArt name={artOf(c)} className="pg-cart__art" />
              <span className="pg-cart__name">{c.title}</span>
            </span>
            <span className="pg-cart__blurb">{c.blurb}</span>
            <span className="pg-cart__best">
              {scores[c.id] ? `Best ${scores[c.id]}${c.unit ?? ""}` : "Not played yet"}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
