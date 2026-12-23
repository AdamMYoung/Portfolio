/** The browser's rules: what an address means, and tab history. Pure, tested in
 *  nav.test.ts. Three sorts of place: the made-up web (`*.ay` and `about:`), real
 *  sites of mine shown live in a frame, and everything else. Most sites
 *  refuse to be framed, so those come from the Wayback Machine; the browser's own
 *  text never says so (it plays itself straight), but the privacy page does. */

export const HOME = "http://home.ay/";
export const searchUrl = (q: string) => `http://search.ay/?q=${encodeURIComponent(q)}`;

/** Real sites that can be framed. Each needs a frame-src entry in security-headers.mjs. */
export const LIVE_HOSTS = [
  "photography.adammyoung.com",
  "byhand.studio",
  "chronicle.adammyoung.com",
  "blurdle.fun",
] as const;
/** This very site: the browser inside the browser. */
const SELF_HOSTS = ["adammyoung.com", "www.adammyoung.com"];
/** Mine, but it only lets itself frame it (frame-ancestors 'self'). */
const REFUSES = ["trailwise.io", "www.trailwise.io"];

export const ARCHIVE = "https://web.archive.org";
const YEAR = 1999;

/** Whatever was typed, as an address. */
export function resolve(input: string): string {
  const text = input.trim();
  if (!text) return HOME;
  if (/^view-source:/i.test(text)) {
    const inner = resolve(text.slice(12));
    return `view-source:${inner.replace(/^view-source:/, "")}`;
  }
  if (/^about:/i.test(text)) return text.toLowerCase().replace(/\s/g, "");
  const typed = /^https?:\/\//i.test(text);
  const hostish = /^[a-z0-9~-]+(\.[a-z0-9-]+)+(:\d+)?([/?#]\S*)?$/i.test(text);
  if (!typed && !hostish) return searchUrl(text);
  const raw = typed ? text : `${/^[^/?#]*\.ay([/?#]|$)/i.test(text) ? "http" : "https"}://${text}`;
  if (!URL.canParse(raw)) return searchUrl(text);
  const url = new URL(raw);
  // Never pass on a password someone pasted.
  url.username = "";
  url.password = "";
  if (url.hostname.endsWith(".ay")) url.protocol = "http:";
  return url.href;
}

export type Place =
  | { kind: "page"; host: string; path: string; query: URLSearchParams }
  | { kind: "source"; of: string }
  | { kind: "live"; src: string; host: string; self?: boolean }
  | { kind: "refused"; href: string; host: string }
  | { kind: "archive"; src: string; host: string };

export function placeOf(url: string): Place {
  if (url.startsWith("view-source:")) return { kind: "source", of: url.slice(12) };
  if (url.startsWith("about:"))
    return { kind: "page", host: url, path: "/", query: new URLSearchParams() };
  const u = new URL(url);
  if (u.hostname.endsWith(".ay"))
    return { kind: "page", host: u.hostname, path: u.pathname, query: u.searchParams };
  if (SELF_HOSTS.includes(u.hostname))
    return { kind: "live", src: u.pathname + u.search + u.hash, host: u.hostname, self: true };
  if (REFUSES.includes(u.hostname)) return { kind: "refused", href: u.href, host: u.hostname };
  if ((LIVE_HOSTS as readonly string[]).includes(u.hostname)) {
    u.protocol = "https:";
    return { kind: "live", src: u.href, host: u.hostname };
  }
  // `if_` is the capture without the Wayback toolbar.
  return { kind: "archive", src: `${ARCHIVE}/web/${YEAR}0601if_/${u.href}`, host: u.hostname };
}

/* ---- tabs ----------------------------------------------------------- */

/** `visit` goes up on every load, reloads included. */
export type Tab = { id: number; stack: string[]; at: number; visit: number };
export type Tabs = { tabs: Tab[]; active: number; next: number };
export const MAX_TABS = 6;

export type TabAction =
  | { type: "go"; url: string }
  | { type: "back" }
  | { type: "forward" }
  | { type: "reload" }
  | { type: "new"; url?: string }
  | { type: "close"; id: number }
  | { type: "pick"; id: number };

export const urlOf = (t: Tab) => t.stack[t.at] ?? HOME;
export const activeTab = (s: Tabs) => s.tabs.find((t) => t.id === s.active) ?? (s.tabs[0] as Tab);
export const openTabs = (url = HOME): Tabs => ({
  tabs: [{ id: 1, stack: [url], at: 0, visit: 0 }],
  active: 1,
  next: 2,
});

export function tabs(s: Tabs, a: TabAction): Tabs {
  const edit = (f: (t: Tab) => Tab): Tabs => ({
    ...s,
    tabs: s.tabs.map((t) => (t.id === s.active ? f(t) : t)),
  });
  const move = (by: number) =>
    edit((t) =>
      t.stack[t.at + by] === undefined ? t : { ...t, at: t.at + by, visit: t.visit + 1 }
    );
  switch (a.type) {
    case "go":
      return edit((t) =>
        urlOf(t) === a.url
          ? { ...t, visit: t.visit + 1 }
          : {
              ...t,
              stack: [...t.stack.slice(0, t.at + 1), a.url],
              at: t.at + 1,
              visit: t.visit + 1,
            }
      );
    case "back":
      return move(-1);
    case "forward":
      return move(1);
    case "reload":
      return edit((t) => ({ ...t, visit: t.visit + 1 }));
    case "new":
      if (s.tabs.length >= MAX_TABS) return s;
      return {
        tabs: [...s.tabs, { id: s.next, stack: [a.url ?? HOME], at: 0, visit: 0 }],
        active: s.next,
        next: s.next + 1,
      };
    case "close": {
      const i = s.tabs.findIndex((t) => t.id === a.id);
      const left = s.tabs.filter((t) => t.id !== a.id);
      // The last tab never closes; it goes home.
      if (!left.length)
        return {
          ...openTabs(),
          active: s.next,
          next: s.next + 1,
          tabs: [{ id: s.next, stack: [HOME], at: 0, visit: 0 }],
        };
      if (s.active !== a.id) return { ...s, tabs: left };
      return { ...s, tabs: left, active: (left[Math.min(i, left.length - 1)] as Tab).id };
    }
    case "pick":
      return { ...s, active: a.id };
  }
}

/* ---- the line ------------------------------------------------------- */

/** How long the "modem" makes each load take. It is theatre: a page can't slow
 *  another site's traffic down, so what's slowed is how fast it is shown. */
export const SPEEDS = [
  { id: "14k", label: "14.4k modem", seconds: 3.5, rate: 1.6 },
  { id: "56k", label: "56k modem", seconds: 1.3, rate: 5.1 },
  { id: "isdn", label: "ISDN", seconds: 0.5, rate: 14.8 },
  { id: "now", label: "Broadband", seconds: 0, rate: 0 },
] as const;
export type Speed = (typeof SPEEDS)[number];
export const speedOf = (id: string): Speed => SPEEDS.find((s) => s.id === id) ?? SPEEDS[1];

/* ---- search --------------------------------------------------------- */

export type Hit = { path: string; title: string; snippet: string; score: number };

/** Searches the site's own files (the ones the terminal reads). */
export function search(files: Record<string, string>, query: string): Hit[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return Object.entries(files)
    .flatMap(([file, body]) => {
      const text = body.toLowerCase();
      if (!words.every((w) => text.includes(w))) return [];
      const title = /^#\s+(.+)$/m.exec(body)?.[1] ?? file;
      const score = words.reduce(
        (t, w) =>
          t + Math.min(9, text.split(w).length - 1) + (title.toLowerCase().includes(w) ? 20 : 0),
        0
      );
      const plain = body
        .replace(/^#.*$/m, "")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/[*_`#>|]/g, "")
        .replace(/\s+/g, " ")
        .trim();
      const at = Math.max(0, plain.toLowerCase().indexOf(words[0] as string) - 60);
      const snippet = `${at ? "…" : ""}${plain.slice(at, at + 170)}…`;
      return [{ path: pathFor(file), title, snippet, score }];
    })
    .sort((a, b) => b.score - a.score);
}

/** `blog/x.md` is the page /blog/x; `projects/x.md` is /projects. */
export function pathFor(file: string): string {
  const name = file.replace(/\.md$/, "");
  if (name.startsWith("projects/")) return "/projects";
  return name === "about" ? "/" : `/${name}`;
}
