"use client";

import { useEffect, useState } from "react";
import { stillHere } from "./shared/client";
import { HERE_EVERY_MS } from "./shared/rules";

/** How many people are on the site right now, by the clock. Says so again every
 *  minute while the tab is in view. Not there at all without shared state. */
export function Online() {
  const [n, setN] = useState<number | null>(null);

  useEffect(() => {
    let live = true;
    let last = 0;
    const beat = async () => {
      // Coming back to the tab beats at once, but not on every flick between tabs.
      if (document.hidden || Date.now() - last < HERE_EVERY_MS / 2) return;
      last = Date.now();
      const online = await stillHere();
      if (live) setN(online);
    };
    const first = setTimeout(beat, 1500);
    const timer = setInterval(beat, HERE_EVERY_MS);
    document.addEventListener("visibilitychange", beat);
    return () => {
      live = false;
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", beat);
    };
  }, []);

  if (!n) return null;
  return (
    <span className="online" title={n === 1 ? "Just you at the moment" : "On the site right now"}>
      <span className="online__lamp" aria-hidden="true" />
      {n.toLocaleString("en-GB")}
      <span className="online__word"> online</span>
    </span>
  );
}
