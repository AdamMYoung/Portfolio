"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { capture } from "./consent";
import { CAT_EVENT, CRASH_EVENT, found, SECRET_EVENT, SECRETS } from "./secrets";
import { count } from "./shared/client";

const DeskCat = dynamic(() => import("./desk-cat"), { ssr: false });
const BlueScreen = dynamic(() => import("./blue-screen"), { ssr: false });

/** How long the desktop has to be left alone before the cat comes out. */
const IDLE_MS = 60_000;

/** Waits for the hidden things to happen and shows them: the "found" note, the
 *  cat and the crash. Nothing is loaded until one does. */
export function SecretsLayer({ onOpenPanel }: { onOpenPanel: (id: string) => void }) {
  const [note, setNote] = useState<{ name: string; count: number } | null>(null);
  const [cat, setCat] = useState(0);
  const [crashed, setCrashed] = useState(false);

  useEffect(() => {
    let hide: ReturnType<typeof setTimeout>;
    const onFound = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      const secret = SECRETS.find((s) => s.id === id);
      if (!secret) return;
      capture("easter_egg", { name: id });
      count(`secret:${id}`);
      setNote({ name: secret.name, count: found().length });
      clearTimeout(hide);
      hide = setTimeout(() => setNote(null), 8000);
    };
    const onCat = () => setCat((n) => n + 1);
    const onCrash = () => setCrashed(true);
    window.addEventListener(SECRET_EVENT, onFound);
    window.addEventListener(CAT_EVENT, onCat);
    window.addEventListener(CRASH_EVENT, onCrash);
    return () => {
      clearTimeout(hide);
      window.removeEventListener(SECRET_EVENT, onFound);
      window.removeEventListener(CAT_EVENT, onCat);
      window.removeEventListener(CRASH_EVENT, onCrash);
    };
  }, []);

  // Once a visit, if nothing is touched for a while (and motion is on).
  useEffect(() => {
    let idle: ReturnType<typeof setTimeout>;
    const stop = () => {
      clearTimeout(idle);
      for (const t of EVENTS) window.removeEventListener(t, wait);
    };
    const wait = () => {
      clearTimeout(idle);
      idle = setTimeout(() => {
        if (document.hidden || document.documentElement.dataset.motion === "off") return wait();
        stop();
        setCat((n) => n + 1);
      }, IDLE_MS);
    };
    for (const t of EVENTS) window.addEventListener(t, wait, { passive: true });
    wait();
    return stop;
  }, []);

  return (
    <>
      <div role="status" className="found-slot">
        {note ? (
          <button
            type="button"
            className="found"
            onClick={() => {
              setNote(null);
              onOpenPanel("trophies");
            }}
          >
            <span className="found__count">
              Secret {note.count} of {SECRETS.length}
            </span>
            <span className="found__name">{note.name}</span>
          </button>
        ) : null}
      </div>
      {cat ? <DeskCat key={cat} onGone={() => setCat(0)} /> : null}
      {crashed ? <BlueScreen onReboot={() => setCrashed(false)} /> : null}
    </>
  );
}
const EVENTS = ["pointermove", "pointerdown", "keydown"] as const;
