"use client";

import { useEffect, useState } from "react";
import { count, getCounts } from "./shared/client";

const KEY = "ay-likes";
const liked = (): string[] => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((s) => typeof s === "string") : [];
  } catch {
    return [];
  }
};

/** A heart at the end of a post, once per browser. Not shown until the tally has
 *  loaded, so it isn't there at all when there's nowhere to keep it. */
export function LikeButton({ slug }: { slug: string }) {
  const [total, setTotal] = useState<number | null>(null);
  const [mine, setMine] = useState(false);

  useEffect(() => {
    let live = true;
    getCounts().then((c) => {
      if (!live || !c) return;
      setMine(liked().includes(slug));
      setTotal(c[`like:${slug}`] ?? 0);
    });
    return () => {
      live = false;
    };
  }, [slug]);

  if (total === null) return null;
  const like = async () => {
    if (mine) return;
    setMine(true);
    setTotal(total + 1);
    const now = await count(`like:${slug}`);
    if (now === null) {
      setMine(false);
      setTotal(total);
      return;
    }
    setTotal(now);
    try {
      localStorage.setItem(KEY, JSON.stringify([...liked(), slug]));
    } catch {}
  };
  return (
    <p className="like">
      <button type="button" className="like__btn" aria-pressed={mine} onClick={like}>
        <span aria-hidden="true">{mine ? "♥" : "♡"}</span> {mine ? "Liked" : "Like this post"}
      </button>
      <span role="status">{total === 1 ? "1 like" : `${total.toLocaleString("en-GB")} likes`}</span>
    </p>
  );
}
