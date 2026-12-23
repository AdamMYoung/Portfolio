"use client";

import Games from "@portfolio/games/arcade";
import { bestScores, SCORE_EVENT } from "@portfolio/games/arcade/scores";
import { useEffect, useState, useSyncExternalStore } from "react";
import { capture } from "../consent";
import { EXTRAS } from "../project-extras";
import { findSecret, found, NONE, onSecret } from "../secrets";
import { HighScores } from "./high-scores";

export default function Arcade() {
  const secrets = useSyncExternalStore(onSecret, found, () => NONE);

  const [last, setLast] = useState<{ id: string; score: number } | null>(null);

  useEffect(() => {
    const onScore = (e: Event) => {
      const { id, score } = (e as CustomEvent<{ id: string; score: number }>).detail;
      setLast({ id, score });
      capture("arcade_score", { game: id, score });
      const best = bestScores();
      if (Object.values(EXTRAS).every((x) => (best[x.cart] ?? 0) > 0)) findSecret("arcade");
    };
    window.addEventListener(SCORE_EVENT, onScore);
    return () => window.removeEventListener(SCORE_EVENT, onScore);
  }, []);

  return (
    <>
      <Games unlocked={secrets.includes("nightdrive")} />
      <HighScores last={last} />
    </>
  );
}
