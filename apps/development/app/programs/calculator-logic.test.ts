import assert from "node:assert/strict";
import { test } from "node:test";
import { type Calc, initial, type Key, keyFor, press } from "./calculator-logic.ts";

const keys = (seq: string): Key[] =>
  [...seq].map((c) => (c === "C" ? ({ t: "clear" } as Key) : (keyFor(c) as Key)));
const calc = (seq: string): Calc => keys(seq).reduce(press, initial);

test("basic arithmetic, chained left to right", () => {
  assert.equal(calc("2+3=").display, "5");
  assert.equal(calc("2+3*4=").display, "20");
  assert.equal(calc("9/3=").display, "3");
});

test("float noise is trimmed", () => {
  assert.equal(calc("0.1+0.2=").display, "0.3");
});

test("divide by zero is an error that the next key recovers from", () => {
  const e = calc("5/0=");
  assert.equal(e.display, "Error");
  assert.equal(press(e, { t: "digit", v: "7" }).display, "7");
});

test("backspace, sign, percent, sqrt, one dot only", () => {
  assert.equal(press(calc("123"), { t: "back" }).display, "12");
  assert.equal(press(calc("5"), { t: "sign" }).display, "-5");
  assert.equal(calc("1.2.3").display, "1.23");
  assert.equal(press(calc("50"), { t: "percent" }).display, "0.5");
  assert.equal(press(calc("200+10"), { t: "percent" }).display, "20");
  assert.equal(press(calc("81"), { t: "sqrt" }).display, "9");
});

test("keyboard mapping", () => {
  assert.deepEqual(keyFor("*"), { t: "op", v: "×" });
  assert.equal(keyFor("q"), null);
});
