"use client";

import { Button } from "@portfolio/ui";
import { useState } from "react";
import { FORTUNES } from "../terminal/core";

const BALL = [
  "It is certain.",
  "Without a doubt.",
  "Yes, definitely.",
  "Most likely.",
  "Ask again later.",
  "Cannot predict now.",
  "Don't count on it.",
  "My sources say no.",
  "Very doubtful.",
  "Outlook: synthwave.",
];

const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)] as T;
const roll = (n: number) => Math.floor(Math.random() * n) + 1;

/** A drawer of small, silly things: fortune cookie, magic 8-ball, coin, dice. */
export default function Oracle() {
  const [said, setSaid] = useState("Pick something.");

  return (
    <div className="oracle">
      <output className="oracle__said" aria-live="polite">
        {said}
      </output>
      <div className="oracle__buttons">
        <Button onClick={() => setSaid(`🥠 ${pick(FORTUNES)}`)}>Fortune cookie</Button>
        <Button onClick={() => setSaid(`🎱 ${pick(BALL)}`)}>Magic 8-ball</Button>
        <Button onClick={() => setSaid(`🪙 ${roll(2) === 1 ? "Heads" : "Tails"}`)}>
          Flip a coin
        </Button>
        <Button onClick={() => setSaid(`🎲 ${roll(6)}`)}>Roll a d6</Button>
        <Button onClick={() => setSaid(`🎲 ${roll(20)}`)}>Roll a d20</Button>
      </div>
    </div>
  );
}
