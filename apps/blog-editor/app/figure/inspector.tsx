"use client";

import {
  type Block,
  type Chart,
  type ChartKind,
  type Entrance,
  type Figure,
  isChart,
  isShape,
  type Loop,
  MAX_HEIGHT,
  MIN_HEIGHT,
  type ShapeKind,
} from "@portfolio/blog/figure";
import { DataGrid } from "./data-grid";
import { Choice, Field, NumberInput, Swatches, TextField, Toggle } from "./fields";

const ENTRANCE_NAMES: Record<Entrance, string> = {
  none: "None (already there)",
  fade: "Fade in",
  rise: "Rise up",
  drop: "Drop in",
  left: "From the left",
  right: "From the right",
  pop: "Pop",
  draw: "Draw / grow",
  type: "Type out",
};
const LOOP_NAMES: Record<Loop, string> = {
  none: "Stay still",
  pulse: "Pulse",
  float: "Float",
  wobble: "Wobble",
  spin: "Spin",
  blink: "Blink",
};
/** Only offer the entrances a block can actually do. */
const entrancesFor = (b: Block): Entrance[] => {
  const all: Entrance[] = ["none", "fade", "rise", "drop", "left", "right", "pop"];
  if (isChart(b) || b.kind === "arrow") return ["draw", ...all];
  if (b.kind === "text" || b.kind === "terminal" || b.kind === "browser") return ["type", ...all];
  return all;
};

const CHART_KINDS: [ChartKind, string][] = [
  ["bar", "Bar"],
  ["line", "Line"],
  ["area", "Area"],
  ["donut", "Donut"],
  ["progress", "Progress"],
];
const SHAPE_KINDS: [ShapeKind, string][] = [
  ["box", "Box"],
  ["pill", "Pill"],
  ["circle", "Circle"],
  ["diamond", "Diamond"],
  ["cylinder", "Database"],
  ["cloud", "Cloud"],
];
const EMOJI = [
  "🚀",
  "⚡",
  "🗺️",
  "⛰️",
  "🥾",
  "📱",
  "💾",
  "🔒",
  "🐛",
  "✅",
  "❌",
  "⚠️",
  "💡",
  "🔥",
  "🎯",
  "⏱️",
];

type Props = {
  figure: Figure;
  block: Block | null;
  many: number;
  images: string[];
  /** `key` groups edits into one undo step while the same thing is being changed. */
  onFigure: (p: Partial<Figure>, key: string) => void;
  onBlock: (p: Partial<Block>, key: string) => void;
  onUpload: () => void;
};

export function Inspector({ figure, block: b, many, images, onFigure, onBlock, onUpload }: Props) {
  if (many > 1)
    return (
      <>
        <h3>{many} blocks selected</h3>
        <p className="fb-hint">
          Drag to move them together. Arrow keys nudge, Delete removes, Cmd/Ctrl+D copies.
        </p>
      </>
    );

  if (!b)
    return (
      <>
        <h3>Figure</h3>
        <TextField
          label="Caption (shown under it)"
          value={figure.caption}
          rows={2}
          onChange={(caption) => onFigure({ caption }, "caption")}
        />
        <TextField
          label="Alt text"
          value={figure.alt}
          rows={3}
          placeholder="Left empty, it’s written for you from the labels and numbers."
          onChange={(alt) => onFigure({ alt }, "alt")}
        />
        <Field label="Height">
          <NumberInput
            label="Height"
            value={figure.height}
            step={10}
            min={MIN_HEIGHT}
            max={MAX_HEIGHT}
            onChange={(height) => onFigure({ height }, "height")}
          />
        </Field>
        <Choice
          label="Background"
          value={figure.background}
          options={[
            ["panel", "Panel"],
            ["grid", "Grid"],
            ["none", "None"],
          ]}
          onChange={(background) => onFigure({ background }, "background")}
        />
        <p className="fb-hint">Select a block to edit it.</p>
      </>
    );

  const set = (p: Record<string, unknown>) =>
    onBlock(p as Partial<Block>, `${b.id}:${Object.keys(p).join()}`);

  return (
    <>
      <h3>{isChart(b) ? "Chart" : b.kind[0]?.toUpperCase() + b.kind.slice(1)}</h3>
      {isChart(b) ? <ChartFields b={b} set={set} /> : null}
      {isShape(b) ? (
        <>
          <TextField label="Label" main value={b.label} onChange={(label) => set({ label })} />
          <TextField label="Second line" value={b.sub} onChange={(sub) => set({ sub })} />
          <TextField label="Emoji" value={b.icon} onChange={(icon) => set({ icon })} />
          <Choice
            label="Shape"
            value={b.kind}
            options={SHAPE_KINDS}
            onChange={(kind) => set({ kind })}
          />
          <Choice
            label="Fill"
            value={b.fill}
            options={[
              ["soft", "Soft"],
              ["solid", "Solid"],
              ["outline", "Outline"],
            ]}
            onChange={(fill) => set({ fill })}
          />
        </>
      ) : null}
      {b.kind === "stat" ? (
        <>
          <TextField label="Number" main value={b.value} onChange={(value) => set({ value })} />
          <TextField label="What it is" value={b.label} onChange={(label) => set({ label })} />
        </>
      ) : null}
      {b.kind === "text" ? (
        <>
          <TextField label="Text" main rows={3} value={b.text} onChange={(text) => set({ text })} />
          <Field label="Size">
            <NumberInput
              label="Size"
              value={b.size}
              min={8}
              max={120}
              onChange={(size) => set({ size })}
            />
          </Field>
          <Choice
            label="Align"
            value={b.align}
            options={[
              ["left", "Left"],
              ["center", "Centre"],
              ["right", "Right"],
            ]}
            onChange={(align) => set({ align })}
          />
          <Choice
            label="Font"
            value={b.font}
            options={[
              ["mono", "Body"],
              ["display", "Heading"],
            ]}
            onChange={(font) => set({ font })}
          />
        </>
      ) : null}
      {b.kind === "icon" ? (
        <>
          <TextField label="Emoji" main value={b.icon} onChange={(icon) => set({ icon })} />
          <div className="fb-emoji">
            {EMOJI.map((e) => (
              <button key={e} type="button" onClick={() => set({ icon: e })}>
                {e}
              </button>
            ))}
          </div>
        </>
      ) : null}
      {b.kind === "terminal" || b.kind === "browser" ? (
        <>
          <TextField
            label={b.kind === "terminal" ? "Title" : "Address"}
            value={b.title}
            onChange={(title) => set({ title })}
          />
          <TextField
            label={b.kind === "terminal" ? "Lines (start commands with $)" : "Page text"}
            main
            rows={5}
            value={b.text}
            onChange={(text) => set({ text })}
          />
        </>
      ) : null}
      {b.kind === "image" ? (
        <div className="fb-row">
          <Field label="Image">
            <select value={b.src} onChange={(e) => set({ src: e.target.value })}>
              <option value="">Choose…</option>
              {b.src && !images.includes(b.src) ? <option value={b.src}>{b.src}</option> : null}
              {images.map((i) => (
                <option key={i} value={i}>
                  {i.split("/").pop()}
                </option>
              ))}
            </select>
          </Field>
          <button type="button" className="ed__btn" onClick={onUpload}>
            Upload…
          </button>
        </div>
      ) : null}
      {b.kind === "arrow" ? (
        <>
          <TextField label="Label" main value={b.label} onChange={(label) => set({ label })} />
          <Choice
            label="Path"
            value={b.route}
            options={[
              ["straight", "Straight"],
              ["curve", "Curve"],
              ["elbow", "Elbow"],
            ]}
            onChange={(route) => set({ route })}
          />
          <Choice
            label="Heads"
            value={b.head}
            options={[
              ["end", "One"],
              ["both", "Both"],
              ["none", "None"],
            ]}
            onChange={(head) => set({ head })}
          />
          <Toggle label="Dots flow along it" value={b.flow} onChange={(flow) => set({ flow })} />
          <Toggle label="Dashed" value={b.dashed} onChange={(dashed) => set({ dashed })} />
        </>
      ) : null}
      {isChart(b) || b.kind === "image" ? null : (
        <Swatches value={b.color} onChange={(color) => set({ color })} />
      )}

      <h3>Animation</h3>
      <Field label="Entrance">
        <select value={b.in} onChange={(e) => set({ in: e.target.value })}>
          {entrancesFor(b).map((e) => (
            <option key={e} value={e}>
              {ENTRANCE_NAMES[e]}
            </option>
          ))}
        </select>
      </Field>
      {b.in === "none" ? null : (
        <div className="fb-pair">
          <Field label="Starts at (s)">
            <NumberInput
              label="Starts at"
              value={b.delay}
              step={0.1}
              min={0}
              max={60}
              onChange={(delay) => set({ delay })}
            />
          </Field>
          <Field label="Takes (s)">
            <NumberInput
              label="Takes"
              value={b.dur}
              step={0.1}
              min={0.1}
              max={30}
              onChange={(dur) => set({ dur })}
            />
          </Field>
        </div>
      )}
      <Field label="Then">
        <select value={b.loop} onChange={(e) => set({ loop: e.target.value })}>
          {(Object.keys(LOOP_NAMES) as Loop[]).map((l) => (
            <option key={l} value={l}>
              {LOOP_NAMES[l]}
            </option>
          ))}
        </select>
      </Field>

      {b.kind === "arrow" ? null : (
        <>
          <h3>Position</h3>
          <div className="fb-pair fb-pair--4">
            {(["x", "y", "w", "h"] as const).map((k) => (
              <Field key={k} label={{ x: "X", y: "Y", w: "Width", h: "Height" }[k]}>
                <NumberInput
                  label={{ x: "X", y: "Y", w: "Width", h: "Height" }[k]}
                  value={b[k]}
                  step={k === "x" || k === "y" ? 1 : 10}
                  min={k === "w" || k === "h" ? 20 : -400}
                  max={1200}
                  onChange={(v) => set({ [k]: v })}
                />
              </Field>
            ))}
          </div>
        </>
      )}
    </>
  );
}

function ChartFields({ b, set }: { b: Chart; set: (p: Partial<Chart>) => void }) {
  return (
    <>
      <Choice
        label="Type"
        value={b.kind}
        options={CHART_KINDS}
        onChange={(kind) => set({ kind })}
      />
      <TextField label="Title" main value={b.title} onChange={(title) => set({ title })} />
      <DataGrid chart={b} onChange={set} />
      {b.kind === "bar" ? (
        <>
          <Toggle
            label="Horizontal"
            value={b.horizontal}
            onChange={(horizontal) => set({ horizontal })}
          />
          <Toggle label="Stacked" value={b.stacked} onChange={(stacked) => set({ stacked })} />
        </>
      ) : null}
      <Toggle label="Show numbers" value={b.values} onChange={(values) => set({ values })} />
      <TextField label="Unit (£, %, ms…)" value={b.unit} onChange={(unit) => set({ unit })} />
      {b.kind === "donut" || b.kind === "progress" ? (
        <Swatches
          label={b.kind === "donut" ? "First slice" : "Colour"}
          value={b.series[0]?.color ?? "cyan"}
          onChange={(color) =>
            set({ series: b.series.map((s, i) => (i === 0 ? { ...s, color } : s)) })
          }
        />
      ) : null}
    </>
  );
}
