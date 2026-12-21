"use client";

import { palette } from "@portfolio/design-tokens";
import { Button } from "@portfolio/ui";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { floodFill, hexToRgba } from "./paint-logic";

type Tool = "pen" | "eraser" | "line" | "rect" | "fill";

const W = 640;
const H = 400;
const COLOURS = [
  "#000000",
  "#ffffff",
  "#7f7f7f",
  palette.magenta,
  palette.magentaSoft,
  palette.purple,
  palette.purpleSoft,
  palette.cyan,
  palette.phosphor,
  palette.amber,
  palette.sunMid,
  "#ff3b30",
  "#34c759",
  "#0a84ff",
  "#8b5a2b",
  palette.voidSoft,
];
const SIZES = [1, 3, 6, 12];
const TOOLS: { id: Tool; label: string }[] = [
  { id: "pen", label: "Pencil" },
  { id: "eraser", label: "Eraser" },
  { id: "line", label: "Line" },
  { id: "rect", label: "Rectangle" },
  { id: "fill", label: "Fill" },
];

/** A small paint program. Canvas 2D only, loaded on demand with the window. */
export default function Paint() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<Tool>("pen");
  const [colour, setColour] = useState(COLOURS[0] as string);
  const [size, setSize] = useState(3);
  const undo = useRef<ImageData[]>([]);
  /** In-progress shape: the canvas as it was, and where the drag started. */
  const drag = useRef<{ base: ImageData; x: number; y: number } | null>(null);
  const last = useRef<{ x: number; y: number } | null>(null);

  const ctx = () => ref.current?.getContext("2d", { willReadFrequently: true }) ?? null;

  useEffect(() => {
    const c = ref.current?.getContext("2d", { willReadFrequently: true });
    if (!c) return;
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, W, H);
  }, []);

  const point = (e: PointerEvent) => {
    const r = (ref.current as HTMLCanvasElement).getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };

  const snapshot = () => {
    const c = ctx();
    if (!c) return;
    undo.current.push(c.getImageData(0, 0, W, H));
    if (undo.current.length > 20) undo.current.shift();
  };

  const style = (c: CanvasRenderingContext2D) => {
    c.lineCap = "round";
    c.lineJoin = "round";
    c.lineWidth = size;
    c.strokeStyle = tool === "eraser" ? "#ffffff" : colour;
    c.fillStyle = c.strokeStyle;
  };

  const down = (e: PointerEvent) => {
    const c = ctx();
    if (!c) return;
    const p = point(e);
    snapshot();
    if (tool === "fill") {
      const img = c.getImageData(0, 0, W, H);
      if (floodFill(img.data, W, H, p.x, p.y, hexToRgba(colour))) c.putImageData(img, 0, 0);
      return;
    }
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    style(c);
    if (tool === "line" || tool === "rect") {
      drag.current = { base: c.getImageData(0, 0, W, H), x: p.x, y: p.y };
    } else {
      last.current = p;
      c.beginPath();
      c.arc(p.x, p.y, Math.max(0.5, size / 2), 0, Math.PI * 2);
      c.fill();
    }
  };

  const move = (e: PointerEvent) => {
    const c = ctx();
    if (!c) return;
    const p = point(e);
    style(c);
    if (drag.current) {
      const { base, x, y } = drag.current;
      c.putImageData(base, 0, 0);
      c.beginPath();
      if (tool === "line") {
        c.moveTo(x, y);
        c.lineTo(p.x, p.y);
      } else c.rect(x, y, p.x - x, p.y - y);
      c.stroke();
    } else if (last.current) {
      c.beginPath();
      c.moveTo(last.current.x, last.current.y);
      c.lineTo(p.x, p.y);
      c.stroke();
      last.current = p;
    }
  };

  const up = () => {
    drag.current = null;
    last.current = null;
  };

  const clear = () => {
    const c = ctx();
    if (!c) return;
    snapshot();
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, W, H);
  };

  const undoLast = () => {
    const img = undo.current.pop();
    if (img) ctx()?.putImageData(img, 0, 0);
  };

  const save = () => {
    const a = Object.assign(document.createElement("a"), {
      href: ref.current?.toDataURL("image/png") ?? "",
      download: "painting.png",
    });
    a.click();
  };

  return (
    <div className="paint">
      <div className="paint__bar" role="toolbar" aria-label="Paint tools">
        {TOOLS.map((t) => (
          <Button key={t.id} aria-pressed={tool === t.id} onClick={() => setTool(t.id)}>
            {t.label}
          </Button>
        ))}
        <span className="paint__sep" aria-hidden="true" />
        {SIZES.map((s) => (
          <Button
            key={s}
            aria-pressed={size === s}
            aria-label={`Brush size ${s}`}
            onClick={() => setSize(s)}
          >
            {s}
          </Button>
        ))}
        <span className="paint__sep" aria-hidden="true" />
        <Button onClick={undoLast}>Undo</Button>
        <Button onClick={clear}>Clear</Button>
        <Button onClick={save}>Save PNG</Button>
      </div>
      <fieldset className="paint__colours">
        <legend className="sr-only">Colour</legend>
        {COLOURS.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={colour === c}
            aria-label={c}
            className="paint__swatch"
            style={{ background: c }}
            onClick={() => setColour(c)}
          />
        ))}
      </fieldset>
      <div className="paint__frame">
        <canvas
          ref={ref}
          width={W}
          height={H}
          className="paint__canvas"
          aria-label="Drawing canvas"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        />
      </div>
    </div>
  );
}
