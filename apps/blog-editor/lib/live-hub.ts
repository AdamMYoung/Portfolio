import { type Doc, mergeDoc, same } from "./live.ts";

/** The posts open right now, in this process's memory. A post is forgotten when
 *  its last window goes, so unsaved work never outlives the windows showing it. */

export type State = { rev: number; doc: Doc | null };
type Client = { id: string; slug: string; send: (event: string, data: unknown) => void };
type Hub = {
  clients: Set<Client>;
  posts: Map<string, { rev: number; doc: Doc }>;
  /** Each post's file as the editor last read or wrote it. */
  files?: Map<string, string>;
};

// Route files are bundled apart and reloaded in development: share one hub.
const shared = globalThis as { __blogEditorLive?: Hub };
const hub = () => {
  shared.__blogEditorLive ??= { clients: new Set(), posts: new Map() };
  return shared.__blogEditorLive;
};

const everyone = (event: string, data: unknown) => {
  for (const c of hub().clients) c.send(event, data);
};
const presence = () =>
  everyone(
    "windows",
    [...hub().clients].filter((c) => c.slug).map(({ id, slug }) => ({ id, slug }))
  );

/** Adds a window and sends it the post as it stands. Returns how to leave. */
export function join(client: Client): () => void {
  const { clients, posts } = hub();
  clients.add(client);
  const now = posts.get(client.slug);
  client.send("state", { rev: now?.rev ?? 0, doc: now?.doc ?? null } satisfies State);
  presence();
  return () => {
    if (!clients.delete(client)) return;
    if (![...clients].some((c) => c.slug === client.slug)) posts.delete(client.slug);
    presence();
  };
}

/** Takes one window's changes since `base`, and passes the result on. */
export function push(slug: string, id: string, base: Doc, doc: Doc): State {
  const { clients, posts } = hub();
  const now = posts.get(slug);
  const next = now ? mergeDoc(base, doc, now.doc) : doc;
  if (now && same(next, now.doc)) return now;
  // Clock-based, so numbers still go up after the server restarts.
  const state = { rev: Math.max(Date.now(), (now?.rev ?? 0) + 1), doc: next };
  posts.set(slug, state);
  for (const c of clients) if (c.slug === slug && c.id !== id) c.send("state", state);
  return state;
}

const files = () => {
  const h = hub();
  h.files ??= new Map();
  return h.files;
};
/** The editor has read a post's file. Not taken in while there's unsaved work on
 *  the post, which was started from the file as it was. */
export function fileRead(slug: string, text: string) {
  if (!hub().posts.get(slug)?.doc.dirty) files().set(slug, text);
}
export const fileWritten = (slug: string, text: string) => files().set(slug, text);
/** Has something other than the editor changed the file (`null`: deleted it)? */
export const changedOutside = (slug: string, onDisk: string | null) => {
  const last = files().get(slug);
  return last !== undefined && last !== onDisk;
};

/** A post file was written or deleted. */
export const listChanged = () => everyone("list", null);
export function deleted(slug: string, by: string | null) {
  hub().posts.delete(slug);
  files().delete(slug);
  for (const c of hub().clients) if (c.slug === slug && c.id !== by) c.send("gone", null);
  listChanged();
}
