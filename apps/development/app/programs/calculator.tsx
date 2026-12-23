"use client";

import { type KeyboardEvent, useEffect, useReducer } from "react";
import { findSecret } from "../secrets";
import { type Calc, initial, type Key, keyFor, press } from "./calculator-logic";

const PAD: { label: string; key: Key; wide?: boolean; kind?: "op" | "fn" }[] = [
  { label: "C", key: { t: "clear" }, kind: "fn" },
  { label: "⌫", key: { t: "back" }, kind: "fn" },
  { label: "%", key: { t: "percent" }, kind: "fn" },
  { label: "÷", key: { t: "op", v: "÷" }, kind: "op" },
  { label: "7", key: { t: "digit", v: "7" } },
  { label: "8", key: { t: "digit", v: "8" } },
  { label: "9", key: { t: "digit", v: "9" } },
  { label: "×", key: { t: "op", v: "×" }, kind: "op" },
  { label: "4", key: { t: "digit", v: "4" } },
  { label: "5", key: { t: "digit", v: "5" } },
  { label: "6", key: { t: "digit", v: "6" } },
  { label: "−", key: { t: "op", v: "-" }, kind: "op" },
  { label: "1", key: { t: "digit", v: "1" } },
  { label: "2", key: { t: "digit", v: "2" } },
  { label: "3", key: { t: "digit", v: "3" } },
  { label: "+", key: { t: "op", v: "+" }, kind: "op" },
  { label: "±", key: { t: "sign" }, kind: "fn" },
  { label: "0", key: { t: "digit", v: "0" } },
  { label: ".", key: { t: "dot" } },
  { label: "=", key: { t: "equals" }, kind: "op" },
];

export default function Calculator() {
  const [state, dispatch] = useReducer((s: Calc, k: Key) => press(s, k), initial);

  // Turned over, 0.7734 says hello. Schoolchildren have known this since 1975.
  const upside = state.display === "0.7734";
  useEffect(() => {
    if (upside) findSecret("upside");
  }, [upside]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // A focused button handles Enter/Space itself.
    if ((e.key === "Enter" || e.key === " ") && e.target instanceof HTMLButtonElement) return;
    const k = keyFor(e.key);
    if (k) {
      e.preventDefault();
      dispatch(k);
    }
  };

  return (
    <div className="calc" onKeyDown={onKeyDown}>
      <output
        className={`calc__display${upside ? " calc__display--over" : ""}`}
        aria-live="polite"
        aria-label="Result"
      >
        {state.display}
      </output>
      <button type="button" className="calc__sqrt rd-btn" onClick={() => dispatch({ t: "sqrt" })}>
        √ square root
      </button>
      <div className="calc__pad">
        {PAD.map((b) => (
          <button
            key={b.label}
            type="button"
            className={`rd-btn calc__key${b.kind ? ` calc__key--${b.kind}` : ""}`}
            onClick={() => dispatch(b.key)}
          >
            {b.label}
          </button>
        ))}
      </div>
    </div>
  );
}
