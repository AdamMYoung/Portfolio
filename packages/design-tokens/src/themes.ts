/**
 * Colour themes: ids and labels here, the actual values in themes.css. A theme
 * is a `data-theme` attribute on <html>; the default (synthwave) is no attribute.
 * Server-safe to import (nothing runs at module load); the functions need a DOM.
 */

export type Theme = { id: string; label: string; blurb: string };

export const THEMES: readonly Theme[] = [
  { id: "synthwave", label: "Synthwave", blurb: "Neon cyan and magenta. The default." },
  { id: "amber", label: "Amber", blurb: "Monochrome amber phosphor, 1982." },
  { id: "green", label: "Green", blurb: "Classic green-screen terminal." },
  { id: "ice", label: "Ice", blurb: "Cold blue, a little violet." },
  { id: "mono", label: "Mono", blurb: "Greyscale. Very serious." },
];

/** Not in the lists. Hot Dog comes from the Konami code, Vaporwave from finding every
 *  secret; both also answer to their names. */
export const HIDDEN_THEMES: readonly Theme[] = [
  { id: "hotdog", label: "Hot Dog", blurb: "Red and yellow. You know the one." },
  { id: "vapor", label: "Vaporwave", blurb: "For whoever found everything." },
];

export const THEME_STORAGE_KEY = "portfolio:theme";
export const THEME_EVENT = "portfolio:theme";

const ALL = [...THEMES, ...HIDDEN_THEMES];
const known = (id: string | null | undefined): id is string => ALL.some((t) => t.id === id);

/** Inline in <head>: applies the saved theme before first paint. */
export const themeHeadScript = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");var ok=${JSON.stringify(ALL.map((x) => x.id))};if(t&&t!=="synthwave"&&ok.indexOf(t)>-1)document.documentElement.dataset.theme=t;}catch(e){}})();`;

export function getTheme(): string {
  if (typeof document === "undefined") return "synthwave";
  const t = document.documentElement.dataset.theme;
  return known(t) ? t : "synthwave";
}

/** Applies and remembers a theme. Returns false for an unknown id. */
export function setTheme(id: string): boolean {
  if (!known(id)) return false;
  const root = document.documentElement;
  if (id === "synthwave") delete root.dataset.theme;
  else root.dataset.theme = id;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, id);
  } catch {
    /* private mode — the theme still applies for this visit */
  }
  window.dispatchEvent(new Event(THEME_EVENT));
  return true;
}

export const findTheme = (id: string) => ALL.find((t) => t.id === id);
