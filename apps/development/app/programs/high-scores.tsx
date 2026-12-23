"use client";

import { CARTS, HIDDEN_CART } from "@portfolio/games/arcade/carts";
import { currentCart, onCart } from "@portfolio/games/arcade/slot";
import { type FormEvent, useEffect, useState, useSyncExternalStore } from "react";
import { getBoards, sendScore } from "../shared/client";
import { BOARD_SIZE, type Boards, initials, isScore } from "../shared/rules";

const KEY = "ay-arcade-initials";
const remembered = () => {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
};

/** Everyone's best, under the game that's in the machine. After a run good
 *  enough for the board it asks for initials; nothing is sent until they're given.
 *  Not shown when there's no shared board. */
export function HighScores({ last }: { last: { id: string; score: number } | null }) {
  const slot = useSyncExternalStore(onCart, currentCart, () => null);
  const [boards, setBoards] = useState<Boards | null>(null);
  const [sent, setSent] = useState<object | null>(null);
  const [me, setMe] = useState(remembered);
  const [note, setNote] = useState("");

  useEffect(() => {
    let live = true;
    getBoards().then((b) => {
      if (live) setBoards(b);
    });
    return () => {
      live = false;
    };
  }, []);

  const cart = [...CARTS, HIDDEN_CART].find((c) => c.id === slot);
  if (!boards || !cart) return null;
  const board = boards[cart.id] ?? [];
  const bar = board.length < BOARD_SIZE ? 0 : (board.at(-1)?.score ?? 0);
  const run =
    last && last !== sent && last.id === cart.id && isScore(last.id, last.score) && last.score > bar
      ? last
      : null;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const who = initials(me);
    if (!run) return;
    if (!who) return setNote("Three letters or numbers, please.");
    const reply = await sendScore(run.id, who, run.score);
    if (!reply) return setNote("The scoreboard didn't answer. Try again?");
    if ("error" in reply) return setNote(reply.error);
    setBoards({ ...boards, [run.id]: reply.board });
    setSent(run);
    setNote("You're on the board.");
    try {
      localStorage.setItem(KEY, who);
    } catch {}
  };

  return (
    <section className="scores">
      <h2>High scores</h2>
      {run ? (
        <form onSubmit={submit}>
          <span>
            {run.score}
            {cart.unit ?? ""} makes the board!
          </span>
          <input
            aria-label="Your initials"
            value={me}
            maxLength={3}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            onChange={(e) => setMe(e.target.value)}
          />
          <button type="submit" className="rd-btn">
            Add it
          </button>
        </form>
      ) : null}
      <p role="status">{note}</p>
      {board.length ? (
        <ol>
          {board.map((s, i) => (
            <li key={s.who} className={s.who === me.toUpperCase() ? "scores__me" : undefined}>
              <span>{i + 1}</span>
              <span>{s.who}</span>
              <span>
                {s.score}
                {cart.unit ?? ""}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p>Nobody yet. It's yours for the taking.</p>
      )}
    </section>
  );
}
