import { ART, type ArtName, PAL } from "./arcade/art.ts";
import type { Sprite } from "./arcade/painter.ts";

/** One of the arcade's sprites as inline SVG, for use outside the games. No
 *  hooks, so it renders on the server. Runs of a colour share a rect. */
export function PixelArt({ name, className }: { name: ArtName; className?: string }) {
  const rows: Sprite = ART[name];
  const rects: { x: number; y: number; w: number; c: string }[] = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      let w = 1;
      while (row[x + w] === row[x]) w++;
      const c = PAL[row[x] as string];
      if (c) rects.push({ x, y, w, c });
      x += w;
    }
  });
  return (
    <svg
      className={className}
      viewBox={`0 0 ${rows[0]?.length ?? 0} ${rows.length}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {rects.map((r) => (
        <rect key={`${r.x}.${r.y}`} x={r.x} y={r.y} width={r.w} height={1} fill={r.c} />
      ))}
    </svg>
  );
}
