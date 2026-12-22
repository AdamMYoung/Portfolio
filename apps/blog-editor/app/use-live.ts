"use client";

import { useEffect, useRef, useState } from "react";
import { type Doc, mergeDoc, same } from "@/lib/live";
import type { State } from "@/lib/live-hub";

type Host = {
  /** The saved post that's open, or "" for a new one (which isn't shared yet). */
  slug: string;
  doc: Doc;
  /** Shows `next`. Must have rendered by the time it returns. */
  apply: (next: Doc, before: Doc) => void;
  onList: () => void;
  onGone: () => void;
};

/** Keeps this window level with every other one open on the same post, whichever
 *  browser it's in: ours go up a moment after they're made, theirs come down as
 *  events. Work typed meanwhile is merged, not overwritten. */
export function useLive(host: Host) {
  const { slug, doc } = host;
  const latest = useRef(host);
  latest.current = host;
  const changed = useRef(() => {});
  const [id] = useState(() => Math.random().toString(36).slice(2));
  const [open, setOpen] = useState<{ id: string; slug: string }[]>([]);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const opened = latest.current.doc;
    /** The last version we and the server agreed on; the file, to begin with. */
    let base = opened;
    let rev = 0;
    let joined = false;
    /** The server hasn't got this post (yet, or since it restarted). */
    let missing = false;
    let ready = false;
    let sending = false;
    let closed = false;
    let waiting: State | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const take = (s: State, since: Doc) => {
      if (!s.doc) return;
      const mine = latest.current.doc;
      const next = mergeDoc(since, mine, s.doc);
      base = s.doc;
      rev = s.rev;
      missing = false;
      if (!same(next, mine)) latest.current.apply(next, mine);
      queue();
    };
    const receive = (s: State) => {
      // Our own change is still on its way: settle that one first.
      if (sending) waiting = s;
      else if (s.rev > rev && s.doc) take(s, base);
    };
    const send = async () => {
      const mine = latest.current.doc;
      if (closed || !ready || sending || (!missing && same(base, mine))) return;
      sending = true;
      let answer: State | null = null;
      try {
        const r = await fetch("/api/live", {
          method: "POST",
          headers: { "x-blog-editor": "1" },
          body: JSON.stringify({ slug, id, base, doc: mine }),
        });
        if (r.ok) answer = (await r.json()) as State;
      } catch {}
      sending = false;
      if (closed) return;
      if (answer) take(answer, mine);
      const next = waiting;
      waiting = null;
      if (next) receive(next);
    };
    const queue = () => {
      clearTimeout(timer);
      timer = setTimeout(send, 60);
    };

    const events = new EventSource(`/api/live?slug=${slug}&id=${id}`);
    events.onopen = () => setOnline(true);
    events.addEventListener("windows", (e) => setOpen(JSON.parse((e as MessageEvent).data)));
    events.addEventListener("state", (e) => {
      const s = JSON.parse((e as MessageEvent).data) as State;
      if (!slug) return;
      ready = true;
      // Just opened, and nobody has unsaved work: the file is the newest there is
      // (it may have been edited outside the editor).
      if (!joined && s.doc && !s.doc.dirty && same(latest.current.doc, opened))
        base = {
          ...s.doc,
          canvas: opened.canvas,
          // The file never has the blank lines being typed at the end.
          body: s.doc.body.trim() === opened.body.trim() ? opened.body : s.doc.body,
        };
      joined = true;
      if (s.doc) receive(s);
      else {
        // Ours is the version to share, or one of them if others are back too.
        missing = true;
        queue();
      }
    });
    events.addEventListener("list", () => latest.current.onList());
    events.addEventListener("gone", () => latest.current.onGone());
    events.onerror = () => {
      ready = false;
      setOnline(false);
    };
    changed.current = () => {
      if (slug) queue();
    };
    return () => {
      closed = true;
      clearTimeout(timer);
      events.close();
      changed.current = () => {};
    };
  }, [slug, id]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `doc` is what changed
  useEffect(() => {
    changed.current();
  }, [doc]);

  const elsewhere = open.filter((o) => o.id !== id);
  return {
    id,
    online,
    /** Other windows on this post, and every post open in another window. */
    others: slug ? elsewhere.filter((o) => o.slug === slug).length : 0,
    elsewhere: new Set(elsewhere.map((o) => o.slug)),
  };
}
