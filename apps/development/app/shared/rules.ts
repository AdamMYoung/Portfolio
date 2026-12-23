/** What the shared state may hold. Pure, and used on both sides: the forms check
 *  before sending and the API checks again. */
import { SECRETS } from "../secrets.ts";

export type Entry = { id: string; name: string; text: string; at: string };
export type Score = { who: string; score: number };
export type Boards = Record<string, Score[]>;
export type Counts = Record<string, number>;

export const NAME_MAX = 30;
export const TEXT_MAX = 280;
export const BOARD_SIZE = 5;

/** The most a run could plausibly score. The board runs on trust (the score is
 *  sent by the page), so this only keeps out the silliest numbers. */
export const CEILINGS: Record<string, number> = {
  "peak-bagger": 20_000,
  "stall-keeper": 50_000,
  patterns: 50_000,
  "golden-hour": 50_000,
  "blurdle-8": 50_000,
  "night-drive": 5_000,
};

/** One line of plain text: no control or invisible direction-changing characters. */
export const clean = (value: unknown, max: number): string =>
  typeof value === "string"
    ? [...value.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\s]+/gu, " ").trim()].slice(0, max).join("")
    : "";

const LINK =
  /https?:|www\.|\b[a-z0-9-]+\.(?:com|net|org|io|ru|cn|xyz|top|info|biz|shop|site|online|co|uk|link|click|app|dev|me|ly|gg)\b/i;
/** Not a full filter: enough to stop the laziest. The rest is deleted by hand. */
const RUDE =
  /\b(?:f+u+c+k\w*|s+h+i+t+\w*|c+u+n+t+s?|w+a+n+k\w*|b+i+t+c+h\w*|n+i+g+g+\w*|f+a+g+(?:g\w*|s)?|r+e+t+a+r+d\w*|r+a+p+e+\w*|p+o+r+n\w*|nazis?|hitler)\b/i;

/** Why a guestbook entry can't go in, or null. */
export function refusal(name: string, text: string): string | null {
  if (!text) return "Write something first.";
  if (LINK.test(text) || LINK.test(name)) return "No links, please.";
  if (RUDE.test(text) || RUDE.test(name)) return "Keep it friendly, please.";
  return null;
}

/** Three letters or digits, as on a real cabinet. */
export const initials = (value: unknown): string | null => {
  const who = typeof value === "string" ? value.toUpperCase() : "";
  return /^[A-Z0-9]{3}$/.test(who) && !/^(?:KKK|FAG|CUM|FUK|FUC|NIG|TIT|ASS|SEX|WTF|CNT)$/.test(who)
    ? who
    : null;
};

export const isScore = (game: unknown, score: unknown): score is number =>
  typeof game === "string" &&
  Object.hasOwn(CEILINGS, game) &&
  Number.isSafeInteger(score) &&
  (score as number) > 0 &&
  (score as number) <= (CEILINGS[game] as number);

/** Every counter there is; anything else is refused. */
export const counters = (posts: readonly string[]): string[] => [
  "visitors",
  "cat",
  ...SECRETS.map((s) => `secret:${s.id}`),
  ...posts.map((p) => `like:${p}`),
];
