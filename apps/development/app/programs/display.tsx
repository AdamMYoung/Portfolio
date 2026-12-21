"use client";

import { findTheme, getTheme, setTheme, THEME_EVENT, THEMES } from "@portfolio/design-tokens";
import { useSyncExternalStore } from "react";
import { capture } from "../consent";

const subscribe = (cb: () => void) => {
  window.addEventListener(THEME_EVENT, cb);
  return () => window.removeEventListener(THEME_EVENT, cb);
};

/** Display properties: pick a colour theme. Same switch as `theme` in the terminal. */
export default function Display() {
  const current = useSyncExternalStore(subscribe, getTheme, () => "synthwave");
  // The hidden theme shows up here once it is switched on, so you can leave it.
  const listed = THEMES.some((t) => t.id === current) ? THEMES : [...THEMES, findTheme(current)];

  return (
    <fieldset className="display">
      <legend>Colour theme</legend>
      {listed.map((t) =>
        t ? (
          <label key={t.id} className="display__row">
            <input
              type="radio"
              name="theme"
              checked={t.id === current}
              onChange={() => {
                setTheme(t.id);
                capture("theme_changed", { theme: t.id });
              }}
            />
            <span className={`display__swatch display__swatch--${t.id}`} aria-hidden="true" />
            <span>
              <strong>{t.label}</strong>
              <br />
              <small>{t.blurb}</small>
            </span>
          </label>
        ) : null
      )}
    </fieldset>
  );
}
