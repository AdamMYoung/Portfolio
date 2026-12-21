"use client";

import { Button } from "@portfolio/ui";
import { useEffect, useRef, useState } from "react";

const KEY = "ay-notepad";

/** A plain text editor. Autosaves to this browser; Save downloads a .txt. */
export default function Notepad() {
  const [text, setText] = useState("");
  const [loaded, setLoaded] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      setText(localStorage.getItem(KEY) ?? "");
    } catch {}
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(KEY, text);
    } catch {}
  }, [text, loaded]);

  const save = () => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "note.txt" });
    a.click();
    URL.revokeObjectURL(url);
  };

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <div className="notepad">
      <div className="notepad__bar">
        <Button onClick={() => setText("")}>New</Button>
        <Button onClick={() => fileRef.current?.click()}>Open…</Button>
        <Button onClick={save}>Save .txt</Button>
        <input
          ref={fileRef}
          type="file"
          accept=".txt,.md,text/*"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f) setText(await f.text());
            e.target.value = "";
          }}
        />
      </div>
      <textarea
        className="notepad__area"
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="Document text"
        placeholder="Start typing. It saves itself, in this browser only."
        spellCheck
      />
      <p className="notepad__status" aria-live="off">
        {words} {words === 1 ? "word" : "words"} · {text.length} characters
      </p>
    </div>
  );
}
