/** The hidden things, and which of them this visitor has found (kept in their
 *  browser only). Some lead to others: the page source points at the basement,
 *  the basement at a floppy disk, the disk at the clock, the clock at a game. */

export const SECRETS = [
  { id: "konami", name: "Thirty Lives", hint: "Ten keys, older than this website." },
  { id: "rmrf", name: "Restored From Backup", hint: "The command you must never run." },
  { id: "bsod", name: "Feeling Blue", hint: "In a shell, a function that calls itself. Twice." },
  { id: "upside", name: "Turn It Over", hint: "What does a calculator say to say hello?" },
  { id: "visitor", name: "Visitor 1,000,000", hint: "On the web, persistence closes pop-ups." },
  { id: "inception", name: "Turtles", hint: "Browse to where you already are." },
  { id: "cat", name: "Pet The Cat", hint: "Leave the desktop alone a while. Or call it." },
  { id: "void", name: "About Nothing", hint: "about: what?" },
  { id: "arcade", name: "Full Shelf", hint: "Score on every cartridge you can see." },
  { id: "basement", name: "Downstairs", hint: "The home page's source has a to-do list." },
  { id: "floppy", name: "Insert Disk 1", hint: "Something in the basement wants mounting." },
  { id: "nightdrive", name: "Wound The Clock", hint: "The disk knows. Julius could read it." },
] as const;
export type SecretId = (typeof SECRETS)[number]["id"];

const KEY = "ay-secrets";
export const SECRET_EVENT = "ay:secret";

let cache: { raw: string | null; ids: readonly SecretId[] } = { raw: null, ids: [] };
/** In memory too, so it all still works where storage is blocked. */
let session: SecretId[] = [];

export function found(): readonly SecretId[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {}
  if (raw === null) return session;
  if (raw !== cache.raw) {
    let ids: unknown = [];
    try {
      ids = JSON.parse(raw);
    } catch {}
    const known = SECRETS.map((s) => s.id);
    cache = { raw, ids: Array.isArray(ids) ? known.filter((k) => ids.includes(k)) : [] };
  }
  return cache.ids;
}
export const NONE: readonly SecretId[] = [];

/** Marks one found and tells the desktop. True the first time. */
export function findSecret(id: SecretId): boolean {
  if (found().includes(id)) return false;
  session = [...found(), id];
  try {
    localStorage.setItem(KEY, JSON.stringify(session));
  } catch {}
  window.dispatchEvent(new CustomEvent(SECRET_EVENT, { detail: id }));
  return true;
}

export function onSecret(cb: () => void) {
  window.addEventListener(SECRET_EVENT, cb);
  return () => window.removeEventListener(SECRET_EVENT, cb);
}

/** Calls the cat, or crashes the machine. See secrets-layer.tsx. */
export const CAT_EVENT = "ay:cat";
export const CRASH_EVENT = "ay:crash";
