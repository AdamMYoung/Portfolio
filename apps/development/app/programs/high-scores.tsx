"use client";

import { CARTS, HIDDEN_CART } from "@portfolio/games/arcade/carts";
import { currentCart, onCart } from "@portfolio/games/arcade/slot";
import { type FormEvent, useEffect, useState, useSyncExternalStore } from "react";
import { getBoards, sendScore } from "../shared/client";
import { BOARD_SIZE, type Boards, initials, isScore, type Score } from "../shared/rules";

const KEY = "ay-arcade-initials";
const remembered = () => {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
};

type Tab = "week" | "all";
const TABS: { id: Tab; label: string }[] = [
  { id: "week", label: "This week" },
  { id: "all", label: "All time" },
];
/** What a score has to beat to be listed. */
const barOf = (board: Score[]) => (board.length < BOARD_SIZE ? 0 : (board.at(-1)?.score ?? 0));

/** Everyone's best, this week's or ever, under the game that's in the machine. After a run good
 *  enough for the board it asks for initials; nothing is sent until they're given.
 *  Not shown when there's no shared board. */
export function HighScores({ last }: { last: { id: string; score: number } | null }) {
  const slot = useSyncExternalStore(onCart, currentCart, () => null);
  const [boards, setBoards] = useState<Boards | null>(null);
  const [sent, setSent] = useState<object | null>(null);
  const [me, setMe] = useState(remembered);
  const [tab, setTab] = useState<Tab>("week");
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
  const both = boards[cart.id] ?? { week: [], all: [], champion: null };
  const board = both[tab];
  // Anything good enough for all time is good enough for the week.
  const bar = barOf(both.week);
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
    setBoards({ ...boards, [run.id]: reply.boards });
    setSent(run);
    setNote("You're on the board.");
    try {
      localStorage.setItem(KEY, who);
    } catch {}
  };

  return (
    <section className="scores">
      <div className="scores__head">
        <h2>High scores</h2>
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className="scores__tab"
            aria-pressed={tab === t.id}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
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
      {tab === "week" ? (
        <p className="scores__foot">
          {both.champion
            ? `Last week's winner: ${both.champion.who}, ${both.champion.score}${cart.unit ?? ""}. `
            : ""}
          A new board starts every Monday.
        </p>
      ) : null}
    </section>
  );
}
