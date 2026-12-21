/** Flood fill over an RGBA buffer (ImageData.data layout). Pure, so it is tested
 *  without a canvas. Scanline fill; `tolerance` is per-channel (0 = exact match). */
export function floodFill(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  x: number,
  y: number,
  fill: [number, number, number, number],
  tolerance = 24
): boolean {
  if (x < 0 || y < 0 || x >= width || y >= height) return false;
  const at = (px: number, py: number) => (py * width + px) * 4;
  const start = at(Math.floor(x), Math.floor(y));
  const target = [
    data[start] ?? 0,
    data[start + 1] ?? 0,
    data[start + 2] ?? 0,
    data[start + 3] ?? 0,
  ];
  if (target.every((v, i) => Math.abs(v - (fill[i] ?? 0)) <= 1)) return false; // already that colour

  const matches = (i: number) =>
    Math.abs((data[i] ?? 0) - (target[0] as number)) <= tolerance &&
    Math.abs((data[i + 1] ?? 0) - (target[1] as number)) <= tolerance &&
    Math.abs((data[i + 2] ?? 0) - (target[2] as number)) <= tolerance &&
    Math.abs((data[i + 3] ?? 0) - (target[3] as number)) <= tolerance;
  const paint = (i: number) => {
    data[i] = fill[0];
    data[i + 1] = fill[1];
    data[i + 2] = fill[2];
    data[i + 3] = fill[3];
  };

  const seen = new Uint8Array(width * height);
  const stack: [number, number][] = [[Math.floor(x), Math.floor(y)]];
  while (stack.length) {
    const [sx, sy] = stack.pop() as [number, number];
    let lx = sx;
    while (lx >= 0 && !seen[sy * width + lx] && matches(at(lx, sy))) lx--;
    lx++;
    let up = false;
    let down = false;
    for (let px = lx; px < width && !seen[sy * width + px] && matches(at(px, sy)); px++) {
      seen[sy * width + px] = 1;
      paint(at(px, sy));
      if (sy > 0) {
        const ok = !seen[(sy - 1) * width + px] && matches(at(px, sy - 1));
        if (ok && !up) stack.push([px, sy - 1]);
        up = ok;
      }
      if (sy < height - 1) {
        const ok = !seen[(sy + 1) * width + px] && matches(at(px, sy + 1));
        if (ok && !down) stack.push([px, sy + 1]);
        down = ok;
      }
    }
  }
  return true;
}

export const hexToRgba = (hex: string): [number, number, number, number] => {
  const n = Number.parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
};
