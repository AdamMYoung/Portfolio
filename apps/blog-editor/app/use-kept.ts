"use client";

import { useEffect, useState } from "react";

/** Things kept in this browser: how the window is set out, and unsaved work. */

const NAME = "blog-editor:";
const read = (key: string): unknown => {
  try {
    return JSON.parse(localStorage.getItem(NAME + key) ?? "null");
  } catch {
    return null;
  }
};
const write = (key: string, value: unknown) => {
  try {
    if (value === null) localStorage.removeItem(NAME + key);
    else localStorage.setItem(NAME + key, JSON.stringify(value));
  } catch {}
};

/** State that's the same next time. The first render always has `initial`, to
 *  match the server's. */
export function usePref<T extends string | boolean>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  useEffect(() => {
    const v = read(key);
    if (typeof v === typeof initial) setValue(v as T);
  }, [key, initial]);
  return [
    value,
    (v: T) => {
      setValue(v);
      write(key, v);
    },
  ] as const;
}

export type Backup = {
  slug: string;
  title: string;
  description: string;
  date: string;
  tagsText: string;
  draft: boolean;
  cover: string;
  body: string;
  at: number;
};
/** Unsaved work, by post ("" for one never saved). */
export const keep = (slug: string, b: Backup) => write(`unsaved:${slug}`, b);
export const forget = (slug: string) => write(`unsaved:${slug}`, null);
export const recall = (slug: string): Backup | null => {
  const b = read(`unsaved:${slug}`) as Backup | null;
  return typeof b?.body === "string" && typeof b.at === "number" ? b : null;
};
