import assert from "node:assert/strict";
import { test } from "node:test";
import { floodFill, hexToRgba } from "./paint-logic.ts";

/** A w×h white canvas with a vertical black wall at column `wall`. */
const canvas = (w: number, h: number, wall: number) => {
  const d = new Uint8ClampedArray(w * h * 4).fill(255);
  for (let y = 0; y < h; y++) for (let c = 0; c < 3; c++) d[(y * w + wall) * 4 + c] = 0;
  return d;
};
const px = (d: Uint8ClampedArray, w: number, x: number, y: number) => [
  ...d.slice((y * w + x) * 4, (y * w + x) * 4 + 3),
];

test("fill stops at a wall and leaves the other side alone", () => {
  const d = canvas(6, 4, 3);
  assert.equal(floodFill(d, 6, 4, 0, 0, hexToRgba("#ff0000")), true);
  assert.deepEqual(px(d, 6, 2, 3), [255, 0, 0]);
  assert.deepEqual(px(d, 6, 3, 1), [0, 0, 0]);
  assert.deepEqual(px(d, 6, 5, 0), [255, 255, 255]);
});

test("filling with the colour already there, or off-canvas, does nothing", () => {
  const d = canvas(4, 4, 2);
  assert.equal(floodFill(d, 4, 4, 0, 0, [255, 255, 255, 255]), false);
  assert.equal(floodFill(d, 4, 4, 9, 9, [0, 0, 0, 255]), false);
});

test("hexToRgba parses", () => {
  assert.deepEqual(hexToRgba("#2de2e6"), [45, 226, 230, 255]);
});
