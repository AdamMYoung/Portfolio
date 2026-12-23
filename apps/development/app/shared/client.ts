/** The browser's side of app/api. Everything resolves to null when the shared
 *  state can't be reached (or isn't set up), and callers fall back to what's in
 *  this browser. */
import type { Boards, Counts, Entry, GameBoards } from "./rules";

async function get<T>(what: string): Promise<T | null> {
  try {
    const res = await fetch(`/api/${what}`);
    if (!res.ok) return null;
    const body = (await res.json()) as T & { persisted?: boolean };
    return body.persisted ? body : null;
  } catch {
    return null;
  }
}

/** `error` is a sentence for the visitor; null means it couldn't be reached. */
async function post<T>(what: string, body: object): Promise<T | { error: string } | null> {
  try {
    const res = await fetch(`/api/${what}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const reply = (await res.json()) as T & { error?: string };
    if (reply.error) return { error: reply.error };
    return res.ok ? reply : null;
  } catch {
    return null;
  }
}

export const getEntries = async () =>
  (await get<{ entries: Entry[] }>("guestbook"))?.entries ?? null;
export const sign = (name: string, text: string) =>
  post<{ entry: Entry }>("guestbook", { name, text });

export const getBoards = async () => (await get<{ boards: Boards }>("scores"))?.boards ?? null;
export const sendScore = (game: string, who: string, score: number) =>
  post<{ boards: GameBoards }>("scores", { game, who, score });

export const getCounts = async () => (await get<{ counts: Counts }>("counts"))?.counts ?? null;
/** Adds one and says what it came to. */
export async function count(name: string): Promise<number | null> {
  const reply = await post<{ count: number }>("counts", { name });
  return reply && "count" in reply ? reply.count : null;
}

/** Says this tab is still open; how many people are, or null. */
export async function stillHere(): Promise<number | null> {
  const reply = await post<{ online: number }>("online", {});
  return reply && "online" in reply ? reply.online : null;
}
