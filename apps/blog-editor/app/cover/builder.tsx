"use client";

import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import {
  type Cover,
  DEFAULT_COVER,
  FRAMES,
  LAYOUTS,
  recipeOf,
  renderCover,
  STYLES,
} from "@/lib/cover";
import { findIcons, ICONS } from "@/lib/cover-icons";
import { type Preset, suggest, surprise } from "@/lib/cover-presets";
import { PALETTES, SCENES } from "@/lib/cover-scenes";
import { Icon } from "../icons";
import { toImage } from "./export";

const TABS = [
  { id: "presets", name: "Presets" },
  { id: "background", name: "Background" },
  { id: "icons", name: "Icons" },
  { id: "colours", name: "Colours" },
  { id: "words", name: "Words" },
] as const;
type Tab = (typeof TABS)[number]["id"];

/** A small picture of a cover. As an image, so each keeps its own gradients. */
function Thumb({ cover }: { cover: Cover }) {
  const src = useMemo(
    () =>
      // Scanlines only shimmer at this size.
      `data:image/svg+xml,${encodeURIComponent(renderCover({ ...cover, scanlines: false }))}`,
    [cover]
  );
  // biome-ignore lint/performance/noImgElement: drawn here, nothing to optimise
  return <img src={src} alt="" loading="lazy" decoding="async" />;
}

function Choices<T extends string>({
  name,
  value,
  all,
  onPick,
}: {
  name: string;
  value: T;
  all: readonly { id: T; name: string }[];
  onPick: (id: T) => void;
}) {
  return (
    <fieldset className="cb-choices">
      <legend>{name}</legend>
      {all.map((x) => (
        <button key={x.id} type="button" aria-pressed={x.id === value} onClick={() => onPick(x.id)}>
          {x.name}
        </button>
      ))}
    </fieldset>
  );
}

type History = { past: Cover[]; now: Cover; next: Cover[]; by: string };
type Move =
  | { do: "set"; cover: Cover; by: string }
  | { do: "undo" }
  | { do: "redo" }
  | { do: "open"; cover: Cover };
function step(h: History, m: Move): History {
  if (m.do === "open") return { past: [], now: m.cover, next: [], by: "" };
  if (m.do === "undo") {
    const last = h.past.at(-1);
    return last ? { past: h.past.slice(0, -1), now: last, next: [h.now, ...h.next], by: "" } : h;
  }
  if (m.do === "redo") {
    const [first, ...rest] = h.next;
    return first ? { past: [...h.past, h.now], now: first, next: rest, by: "" } : h;
  }
  // One drag of a slider, or one run of typing, is one step back.
  const same = m.by !== "" && m.by === h.by;
  return { past: same ? h.past : [...h.past, h.now].slice(-80), now: m.cover, next: [], by: m.by };
}

type Props = {
  title: string;
  tags: string;
  description: string;
  slug: string;
  /** The post's cover now. One made here opens where it was left. */
  current: string;
  /** Saves the picture and sets it as the cover. False if that failed. */
  onUse: (file: File) => Promise<boolean>;
  onClose: () => void;
};

export function CoverBuilder(p: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  // Fixed while it's open, so presets don't move about as you use them.
  const [ideas] = useState(() => suggest(p));
  const [{ past, now: cover, next }, dispatch] = useReducer(step, null, () => ({
    past: [],
    now: ideas.best[0]?.cover ?? DEFAULT_COVER,
    next: [],
    by: "",
  }));
  const [tab, setTab] = useState<Tab>("presets");
  const [find, setFind] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [reopened, setReopened] = useState(false);
  const changed = past.length > 0;

  const set = (patch: Partial<Cover>, by = "") =>
    dispatch({ do: "set", cover: { ...cover, ...patch }, by });

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  const { current } = p;
  useEffect(() => {
    if (!/\.(png|jpe?g)$/i.test(current)) return;
    let live = true;
    fetch(current)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((b) => {
        const was = b && recipeOf(new Uint8Array(b));
        if (!live || !was) return;
        dispatch({ do: "open", cover: was });
        setReopened(true);
        setTab("background");
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [current]);

  const close = () => {
    if (!changed || window.confirm("Close without using this cover?")) p.onClose();
  };

  const startFrom = ({ cover: c }: Preset) =>
    set({
      ...c,
      // Words are yours: a preset leaves them be, and a cover with no icons needs some.
      title: cover.title || (c.layout === "none" ? p.title.slice(0, 120) : ""),
      label: cover.label,
    });

  const toggleIcon = (id: string) => {
    const has = cover.icons.includes(id);
    const max = LAYOUTS.find((l) => l.id === cover.layout)?.max ?? 0;
    if (has) return set({ icons: cover.icons.filter((x) => x !== id) });
    if (!max) return set({ layout: "solo", icons: [id] });
    // With the arrangement full, the last one makes way, so a pick always shows.
    set({ icons: [...cover.icons.slice(0, max - 1), id] });
  };
  const pickLayout = (layout: Cover["layout"]) => set({ layout });

  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    setProblem("");
    try {
      await job();
    } catch (e) {
      setProblem((e as Error).message || "That didn't work.");
    } finally {
      setBusy(false);
    }
  };
  const use = () =>
    run(async () => {
      if (await p.onUse(await toImage(cover, "cover.jpg", "image/jpeg"))) p.onClose();
      else setProblem("Couldn't save it. The editor's status line says why.");
    });
  const download = () =>
    run(async () => {
      const f = await toImage(cover, `${p.slug || "cover"}-cover.png`, "image/png");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(f);
      a.download = f.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    });

  const picture = useMemo(() => renderCover(cover), [cover]);
  // Backgrounds are shown in the cover's own colours, without its icons.
  const bare = (patch: Partial<Cover>): Cover => ({
    ...DEFAULT_COVER,
    layout: "none",
    palette: cover.palette,
    scene: cover.scene,
    depth: 1,
    ...patch,
  });
  const groups = findIcons(find);
  const max = LAYOUTS.find((l) => l.id === cover.layout)?.max ?? 0;

  const grid = (list: Preset[]) => (
    <div className="cb-grid">
      {list.map((x) => (
        <button key={x.name} type="button" className="cb-card" onClick={() => startFrom(x)}>
          <Thumb cover={x.cover} />
          <span>{x.name}</span>
        </button>
      ))}
    </div>
  );

  return (
    <dialog
      ref={dialog}
      className="fb cb"
      aria-label="Cover builder"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        // The editor behind has shortcuts of its own.
        e.stopPropagation();
        if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z") return;
        e.preventDefault();
        dispatch({ do: e.shiftKey ? "redo" : "undo" });
      }}
    >
      <header className="fb__top">
        <h2>Cover builder</h2>
        <button
          type="button"
          className="ed__btn"
          disabled={!past.length}
          onClick={() => dispatch({ do: "undo" })}
        >
          ↶ Undo
        </button>
        <button
          type="button"
          className="ed__btn"
          disabled={!next.length}
          onClick={() => dispatch({ do: "redo" })}
        >
          ↷ Redo
        </button>
        <span className="fb__sep" />
        <button
          type="button"
          className="ed__btn"
          title="A new background, colours and icons. Your words stay."
          onClick={() =>
            dispatch({
              do: "set",
              cover: surprise(cover, Math.floor(Math.random() * 1e9)),
              by: "",
            })
          }
        >
          Surprise me
        </button>
        <span className="ed__spacer" />
        <button type="button" className="ed__btn" onClick={close}>
          Cancel
        </button>
        <button type="button" className="ed__btn" disabled={busy} onClick={download}>
          Download PNG
        </button>
        <button type="button" className="ed__btn ed__btn--primary" disabled={busy} onClick={use}>
          {busy ? "Making it…" : "Use as cover"}
        </button>
      </header>

      <aside className="cb-side">
        <div className="cb-tabs" role="tablist" aria-label="Parts of the cover">
          {TABS.map((t, k) => (
            <button
              key={t.id}
              id={`cb-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              aria-controls="cb-panel"
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => setTab(t.id)}
              onKeyDown={(e) => {
                const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                const to = by && TABS[(k + by + TABS.length) % TABS.length];
                if (!to) return;
                setTab(to.id);
                document.getElementById(`cb-tab-${to.id}`)?.focus();
              }}
            >
              {t.name}
            </button>
          ))}
        </div>

        <div className="cb-panel" id="cb-panel" role="tabpanel" aria-labelledby={`cb-tab-${tab}`}>
          {tab === "presets" ? (
            <>
              {ideas.best.length ? (
                <>
                  <h3>For this post</h3>
                  {grid(ideas.best)}
                </>
              ) : null}
              <h3>All presets</h3>
              {grid(ideas.all)}
            </>
          ) : null}

          {tab === "background" ? (
            <>
              <button
                type="button"
                className="ed__btn cb-wide"
                onClick={() => set({ seed: Math.floor(Math.random() * 1e6) })}
              >
                Shuffle the details
              </button>
              <div className="cb-grid">
                {SCENES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="cb-card"
                    aria-pressed={cover.scene === s.id}
                    onClick={() => set({ scene: s.id })}
                  >
                    <Thumb cover={bare({ scene: s.id })} />
                    <span>{s.name}</span>
                  </button>
                ))}
              </div>
              <Range
                name="Strength"
                value={cover.depth}
                min={0.2}
                max={1}
                onChange={(depth) => set({ depth }, "depth")}
              />
              <Choices
                name="Frame"
                value={cover.frame}
                all={FRAMES}
                onPick={(frame) => set({ frame })}
              />
              <label className="cb-check">
                <input
                  type="checkbox"
                  checked={cover.scanlines}
                  onChange={(e) => set({ scanlines: e.target.checked })}
                />
                Scanlines
              </label>
            </>
          ) : null}

          {tab === "icons" ? (
            <>
              <Choices name="Arrangement" value={cover.layout} all={LAYOUTS} onPick={pickLayout} />
              <Choices
                name="Style"
                value={cover.style}
                all={STYLES}
                onPick={(style) => set({ style })}
              />
              <Range
                name="Size"
                value={cover.size}
                min={0.6}
                max={1.4}
                onChange={(size) => set({ size }, "size")}
              />
              <h3>Picked</h3>
              {cover.icons.length ? (
                <ol className="cb-picked">
                  {cover.icons.map((id, k) => (
                    <li key={id} data-off={k >= max}>
                      <Glyph id={id} />
                      {ICONS.get(id)?.name}
                      {k ? (
                        <button
                          type="button"
                          title="Move earlier"
                          aria-label={`Move ${ICONS.get(id)?.name} earlier`}
                          onClick={() => {
                            const icons = [...cover.icons];
                            icons.splice(k - 1, 2, id, icons[k - 1] as string);
                            set({ icons });
                          }}
                        >
                          ↑
                        </button>
                      ) : null}
                      <button
                        type="button"
                        title="Remove"
                        aria-label={`Remove ${ICONS.get(id)?.name}`}
                        onClick={() => toggleIcon(id)}
                      >
                        <Icon name="close" />
                      </button>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="fb-hint">None yet. Pick some below.</p>
              )}
              {cover.icons.length > max ? (
                <p className="fb-hint">
                  {max
                    ? `This arrangement shows the first ${max === 1 ? "one" : max}.`
                    : "This arrangement has no icons."}
                </p>
              ) : null}
              <input
                type="text"
                className="fb__find"
                placeholder="Find an icon: hosting, hills, guitar…"
                aria-label="Find an icon"
                value={find}
                onChange={(e) => setFind(e.target.value)}
              />
              {groups.length ? null : <p className="fb-hint">Nothing by that name.</p>}
              {groups.map((g) => (
                <section key={g.name}>
                  <h3>{g.name}</h3>
                  <div className="cb-icons">
                    {g.icons.map((x) => (
                      <button
                        key={x.id}
                        type="button"
                        title={x.name}
                        aria-label={x.name}
                        aria-pressed={cover.icons.includes(x.id)}
                        onClick={() => toggleIcon(x.id)}
                      >
                        <Glyph id={x.id} />
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </>
          ) : null}

          {tab === "colours" ? (
            <div className="cb-grid">
              {PALETTES.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  className="cb-card"
                  aria-pressed={cover.palette === x.id}
                  onClick={() => set({ palette: x.id })}
                >
                  <Thumb cover={bare({ palette: x.id })} />
                  <span>
                    {x.name}
                    <i aria-hidden="true">
                      {[x.a, x.b, x.c].map((col) => (
                        <b key={col} style={{ background: col }} />
                      ))}
                    </i>
                  </span>
                </button>
              ))}
            </div>
          ) : null}

          {tab === "words" ? (
            <>
              <p className="fb-hint">
                The post already shows its title above the cover, so words are optional. They help
                when a link is shared.
              </p>
              <div className="ed-field">
                <label htmlFor="cb-title">Title</label>
                <textarea
                  id="cb-title"
                  rows={3}
                  maxLength={120}
                  value={cover.title}
                  placeholder="None"
                  onChange={(e) => set({ title: e.target.value.replace(/\n+/g, " ") }, "title")}
                />
                <div className="ed-row">
                  <button
                    type="button"
                    className="ed__btn"
                    disabled={!p.title.trim() || cover.title === p.title.slice(0, 120)}
                    onClick={() => set({ title: p.title.slice(0, 120) })}
                  >
                    Use the post’s title
                  </button>
                  <button
                    type="button"
                    className="ed__btn"
                    disabled={!cover.title}
                    onClick={() => set({ title: "" })}
                  >
                    Clear
                  </button>
                </div>
              </div>
              <div className="ed-field">
                <label htmlFor="cb-label">Small line above it</label>
                <input
                  id="cb-label"
                  maxLength={40}
                  value={cover.label}
                  placeholder="None"
                  onChange={(e) => set({ label: e.target.value }, "label")}
                />
              </div>
            </>
          ) : null}
        </div>
      </aside>

      <div className="cb-stage">
        <div
          className="cb-picture"
          role="img"
          aria-label="Your cover"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: our own renderer's output, with words escaped
          dangerouslySetInnerHTML={{ __html: picture }}
        />
        <p className="fb-hint" role="status">
          {problem ||
            (reopened && !changed
              ? "This is the post’s cover, ready to change. Using it again saves a new copy."
              : "1600 × 840, the shape shared links use.")}
        </p>
      </div>
    </dialog>
  );
}

const Glyph = ({ id }: { id: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={ICONS.get(id)?.d} />
  </svg>
);

function Range({
  name,
  value,
  min,
  max,
  onChange,
}: {
  name: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    <label className="cb-range">
      {name}
      <input
        type="range"
        min={min}
        max={max}
        step={0.05}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <output>{Math.round(value * 100)}%</output>
    </label>
  );
}
