/** What the desktop adds to a project beyond its MDX: a sprite, a cartridge in
 *  the arcade and a page on the made-up web. Keyed by slug in content/projects.
 *  Colours are `.accent--<slug>` in globals.css. */
export const EXTRAS = {
  trailwise: { art: "mountain", cart: "peak-bagger", game: "Peak Bagger", web: "trailwise.ay" },
  byhand: { art: "mug", cart: "stall-keeper", game: "Stall Keeper", web: "byhand.ay" },
  chronicle: { art: "diary", cart: "patterns", game: "Patterns", web: "chronicle.ay" },
  photography: { art: "camera", cart: "golden-hour", game: "Golden Hour", web: "photos.ay" },
  blurdle: { art: "puzzle", cart: "blurdle-8", game: "Blurdle 8-Bit", web: "blurdle.ay" },
} as const;
export type ProjectSlug = keyof typeof EXTRAS;
export const isProject = (s: string): s is ProjectSlug => Object.hasOwn(EXTRAS, s);
