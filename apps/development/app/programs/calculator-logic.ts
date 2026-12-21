/** The calculator's state machine, kept pure so it can be tested. It works like
 *  the classic desktop one: operations run as you press them (no precedence). */

export type Op = "+" | "-" | "×" | "÷";
export type Calc = {
  display: string;
  acc: number | null;
  op: Op | null;
  /** The next digit starts a new number rather than appending. */
  fresh: boolean;
  error: boolean;
};

export const initial: Calc = { display: "0", acc: null, op: null, fresh: true, error: false };

const apply = (a: number, op: Op, b: number) =>
  op === "+" ? a + b : op === "-" ? a - b : op === "×" ? a * b : b === 0 ? Number.NaN : a / b;

/** Trims float noise (0.1 + 0.2) and keeps the readout short. */
export const show = (n: number) =>
  Number.isFinite(n) ? String(Number.parseFloat(n.toPrecision(12))) : "Error";

export type Key =
  | { t: "digit"; v: string }
  | { t: "dot" }
  | { t: "op"; v: Op }
  | { t: "equals" }
  | { t: "clear" }
  | { t: "back" }
  | { t: "sign" }
  | { t: "percent" }
  | { t: "sqrt" };

export function press(s: Calc, k: Key): Calc {
  if (k.t === "clear") return initial;
  if (s.error) return press(initial, k);
  const cur = Number(s.display);

  switch (k.t) {
    case "digit":
      return s.fresh || s.display === "0"
        ? { ...s, display: k.v, fresh: false }
        : s.display.replace(/\D/g, "").length >= 15
          ? s
          : { ...s, display: s.display + k.v };
    case "dot":
      if (s.fresh) return { ...s, display: "0.", fresh: false };
      return s.display.includes(".") ? s : { ...s, display: `${s.display}.` };
    case "back":
      if (s.fresh) return s;
      return {
        ...s,
        display: s.display.length > 1 && s.display !== "-0" ? s.display.slice(0, -1) || "0" : "0",
      };
    case "sign":
      return {
        ...s,
        display: s.display.startsWith("-")
          ? s.display.slice(1)
          : s.display === "0"
            ? s.display
            : `-${s.display}`,
      };
    case "percent":
      return {
        ...s,
        display: show(s.acc !== null && s.op ? (s.acc * cur) / 100 : cur / 100),
        fresh: true,
      };
    case "sqrt":
      return cur < 0
        ? { ...initial, display: "Error", error: true }
        : { ...s, display: show(Math.sqrt(cur)), fresh: true };
    case "op": {
      // Chained: 2 + 3 × → runs 2 + 3 first.
      if (s.acc !== null && s.op && !s.fresh) {
        const r = apply(s.acc, s.op, cur);
        return Number.isFinite(r)
          ? { display: show(r), acc: r, op: k.v, fresh: true, error: false }
          : { ...initial, display: "Error", error: true };
      }
      return { ...s, acc: cur, op: k.v, fresh: true };
    }
    case "equals": {
      if (s.acc === null || !s.op) return { ...s, fresh: true };
      const r = apply(s.acc, s.op, cur);
      return Number.isFinite(r)
        ? { display: show(r), acc: null, op: null, fresh: true, error: false }
        : { ...initial, display: "Error", error: true };
    }
  }
}

/** Maps a keyboard key to a calculator key (or null). */
export function keyFor(key: string): Key | null {
  if (/^\d$/.test(key)) return { t: "digit", v: key };
  switch (key) {
    case ".":
    case ",":
      return { t: "dot" };
    case "+":
      return { t: "op", v: "+" };
    case "-":
      return { t: "op", v: "-" };
    case "*":
    case "x":
      return { t: "op", v: "×" };
    case "/":
      return { t: "op", v: "÷" };
    case "Enter":
    case "=":
      return { t: "equals" };
    case "Backspace":
      return { t: "back" };
    case "Delete":
    case "c":
    case "C":
      return { t: "clear" };
    case "%":
      return { t: "percent" };
    default:
      return null;
  }
}
