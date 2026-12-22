"use client";

import { PostArticle } from "@portfolio/blog/article";
import type { Figure } from "@portfolio/blog/figure";
import type { PostMeta } from "@portfolio/blog/frontmatter";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { type Check, checks } from "@/lib/checks";
import { collapse, edited, plain, toBody, toView } from "@/lib/chips";
import { altFromFilename, type Edit, insertBlock, slugify } from "@/lib/edit";
import { EMPTY } from "@/lib/figure-library";
import { figureAt, figuresIn, toFence } from "@/lib/figure-ops";
import { headingsOf } from "@/lib/highlight";
import { type Doc, diff, shift } from "@/lib/live";
import { CoverBuilder } from "./cover/builder";
import { Details, splitTags } from "./details";
import { useAgentTools } from "./figure/agent-tools";
import { type BuilderHandle, FigureBuilder } from "./figure/builder";
import { Help } from "./help";
import { Icon, type IconName } from "./icons";
import { type SourceHandle, SourcePane } from "./source-pane";
import { TOOLS, type Tool } from "./tools";
import { type Backup, forget, keep, recall, usePref } from "./use-kept";
import { useLive } from "./use-live";
import { useScrollSync } from "./use-scroll-sync";

type ListItem = {
  slug: string;
  title: string;
  date: string;
  draft: boolean;
  tags: string[];
  problems: string[];
};

const today = () => new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD, local time
const clock = (t: number | Date = new Date()) =>
  new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

const call = (url: string, init: RequestInit = {}) =>
  fetch(url, { ...init, headers: { "x-blog-editor": "1", ...init.headers } });

const MODES = [
  { id: "write", name: "Write", icon: "write", title: "Just the writing" },
  { id: "split", name: "Split", icon: "split", title: "Writing and preview, side by side" },
  { id: "read", name: "Read", icon: "read", title: "Just the preview" },
] as const satisfies { id: string; name: string; icon: IconName; title: string }[];
type Mode = (typeof MODES)[number]["id"];

const isMac = () => /Mac|iP(hone|ad)/.test(navigator.platform);

export function Editor() {
  const [posts, setPosts] = useState<ListItem[]>([]);
  const [slug, setSlug] = useState("");
  const [isNew, setIsNew] = useState(true);
  const slugTouched = useRef(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(today());
  const [tagsText, setTagsText] = useState("");
  const [draft, setDraft] = useState(true);
  const [cover, setCover] = useState("");
  const [body, setBody] = useState("");
  const [dirty, setDirty] = useState(false);
  const [savedAt, setSavedAt] = useState(0);
  /** A draft that can't go on saving itself until someone has had a look. */
  const [stuck, setStuck] = useState(false);
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [preview, setPreview] = useState({ html: "", readingMinutes: 1, words: 0 });
  const [images, setImages] = useState<string[]>([]);
  /** Unsaved work from last time, which this post was opened without. */
  const [backup, setBackup] = useState<Backup | null>(null);
  /** The figure being built: a new one, or the block at `range` in the source. */
  const [covering, setCovering] = useState(false);
  const [building, setBuilding] = useState<{
    figure: Figure | null;
    range: [number, number] | null;
    unsaved?: boolean;
    touched?: boolean;
  } | null>(null);
  /** What's on the builder's canvas now. */
  const [canvas, setCanvas] = useState<Figure | null>(null);
  const builder = useRef<BuilderHandle>(null);
  const build = (b: typeof building) => {
    setBuilding(b);
    setCanvas(b?.figure ?? null);
  };

  // How the window is set out, remembered for next time.
  const [mode, setMode] = usePref<Mode>("mode", "split");
  const [side, setSide] = usePref<boolean>("side", true);
  const [details, setDetails] = useState(false);
  const [more, setMore] = useState(false);
  const [help, setHelp] = useState(false);

  const area = useRef<HTMLTextAreaElement>(null);
  const source = useRef<SourceHandle>(null);
  const reader = useRef<HTMLDivElement>(null);
  const titleInput = useRef<HTMLInputElement>(null);
  const descriptionInput = useRef<HTMLTextAreaElement>(null);
  /** Has the cursor been put anywhere in this post yet? If not, add at the end. */
  const placed = useRef(false);
  /** The source as shown: figures stand as one line each unless asked for in full. */
  const [showCode, setShowCode] = useState(false);
  const show = showCode ? plain : collapse;
  const view = useMemo(() => show(body), [body, show]);
  const known = useRef(new Map<string, string>());
  for (const [chip, fence] of view.fences) known.current.set(chip, fence);
  const bodyFile = useRef<HTMLInputElement>(null);
  const coverFile = useRef<HTMLInputElement>(null);

  const tags = splitTags(tagsText);
  const meta: PostMeta = { title, description, date, tags, draft, cover: cover || null };
  const outline = useMemo(() => headingsOf(view.text), [view.text]);
  const todo = checks({ title, description, tags, body });
  const knownTags = useMemo(() => {
    const n = new Map<string, number>();
    for (const t of posts.flatMap((p) => p.tags)) n.set(t, (n.get(t) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1]).map(([t]) => t);
  }, [posts]);

  const say = useCallback((text: string, error = false) => setStatus({ text, error }), []);
  /** Was the last change made in this window? The one it was made in saves it. */
  const mine = useRef(false);
  const touch = () => {
    mine.current = true;
    setDirty(true);
  };
  const sync = useScrollSync({ area, source, reader, outline, chips: view.chips });

  const refreshList = useCallback(async () => {
    const r = await call("/api/posts");
    if (r.ok) setPosts(((await r.json()) as { posts: ListItem[] }).posts);
  }, []);

  useEffect(() => {
    refreshList();
  }, [refreshList]);

  // Existing images for the cover picker.
  const refreshImages = useCallback(async (forSlug: string) => {
    if (!forSlug) return setImages([]);
    const r = await call(`/api/images?slug=${encodeURIComponent(forSlug)}`);
    if (r.ok) setImages(((await r.json()) as { images: string[] }).images);
  }, []);
  useEffect(() => {
    refreshImages(slug);
  }, [slug, refreshImages]);

  // Live preview: the server renders it with the blog's own pipeline.
  useEffect(() => {
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await call("/api/preview", {
          method: "POST",
          body: JSON.stringify({ body }),
          signal: ctl.signal,
        });
        if (r.ok) setPreview((await r.json()) as typeof preview);
      } catch {}
    }, 150);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [body]);

  /* ---- other windows ------------------------------------------------ */
  const doc = useMemo<Doc>(
    () => ({
      title,
      description,
      date,
      tagsText,
      draft,
      cover,
      body,
      dirty,
      canvas: building && {
        figure: canvas ?? EMPTY,
        range: building.range,
        unsaved: !!building.unsaved,
      },
    }),
    [title, description, date, tagsText, draft, cover, body, dirty, building, canvas]
  );
  const live = useLive({
    slug: isNew ? "" : slug,
    doc,
    apply: (next, before) => {
      const ta = area.current;
      const was = ta && { text: ta.value, from: ta.selectionStart, to: ta.selectionEnd };
      // At once, so a key pressed next lands in the new text and not the old.
      flushSync(() => {
        setTitle(next.title);
        setDescription(next.description);
        setDate(next.date);
        setTagsText(next.tagsText);
        setDraft(next.draft);
        setCover(next.cover);
        setBody(next.body);
        setDirty(next.dirty);
        mine.current = false;
        const c = next.canvas;
        if (!c) {
          setBuilding(null);
          setCanvas(null);
          return;
        }
        setBuilding((b) =>
          b
            ? { ...b, range: c.range, unsaved: c.unsaved }
            : { figure: c.figure, range: c.range, unsaved: c.unsaved, touched: true }
        );
        setCanvas(c.figure);
        if (JSON.stringify(c.figure) !== JSON.stringify(before.canvas?.figure))
          builder.current?.show(c.figure, "elsewhere");
      });
      // Changing the text sends the cursor to the end: put it back by its words.
      if (ta && was && ta.value !== was.text) {
        const x = diff(was.text, ta.value);
        ta.setSelectionRange(shift(was.from, x), shift(was.to, x));
      }
      if (before.dirty && !next.dirty) setSavedAt(Date.now());
      // Drafts save themselves, so there's nothing in it for anyone to know.
      if (next.draft) return;
      if (before.dirty && !next.dirty) say(`Saved in another window at ${clock()}`);
      else if (!before.dirty && next.dirty) say("Picked up unsaved changes from another window");
    },
    onList: refreshList,
    onGone: () => {
      setIsNew(true);
      setDirty(true);
      setStuck(true);
      say("Deleted in another window. Save to bring it back.", true);
    },
  });

  /* ---- saving ------------------------------------------------------- */
  const now = { slug, isNew, title, description, date, tagsText, draft, cover, body, dirty };
  const latest = useRef(now);
  latest.current = now;
  /** Goes up with each post opened: a save that ends after that isn't about this one. */
  const visit = useRef(0);
  const write = async (change: { draft?: boolean }, auto: boolean): Promise<boolean> => {
    const was = latest.current;
    const on = visit.current;
    if (auto && !was.dirty) return true; // an earlier save got to it
    if (!was.slug) {
      if (!auto) {
        titleInput.current?.focus();
        say("Give the post a title first.", true);
      }
      return false;
    }
    const meta = {
      title: was.title,
      description: was.description,
      date: was.date,
      tags: splitTags(was.tagsText),
      cover: was.cover,
      draft: change.draft ?? was.draft,
    };
    const how = new URLSearchParams({
      ...(was.isNew ? { create: "1" } : {}),
      ...(auto ? { auto: "1" } : {}),
    });
    const r = await call(`/api/posts/${was.slug}?${how}`, {
      method: "PUT",
      body: JSON.stringify({ meta, body: was.body }),
    }).catch(() => null);
    if (visit.current !== on) return !!r?.ok;
    if (!r?.ok) {
      const why = (await r?.json().catch(() => null)) as { error?: string } | null | undefined;
      // The server going away mends itself; anything else needs a person.
      if (r) setStuck(true);
      if (r || !auto) say(why?.error ?? "Couldn't save. Is the editor's server running?", true);
      return false;
    }
    const is = latest.current;
    const typed = (
      ["title", "description", "date", "tagsText", "draft", "cover", "body"] as const
    ).some((k) => is[k] !== was[k]);
    setDraft(meta.draft);
    setSlug(was.slug);
    setIsNew(false);
    // What was typed while it was saving still has to be.
    setDirty(typed);
    setSavedAt(Date.now());
    setStuck(false);
    setBackup(null);
    if (was.isNew) address(was.slug);
    if (auto) setStatus((x) => (x?.error ? null : x));
    else if (change.draft === undefined) say("Saved");
    else
      say(
        change.draft ? "Moved back to drafts" : "Published. It goes live when you commit and push."
      );
    refreshList();
    return true;
  };
  /** One at a time, so that an older save can't land on top of a newer one. */
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const save = (change: { draft?: boolean } = {}, auto = false): Promise<boolean> => {
    const next = queue.current.then(() => write(change, auto));
    queue.current = next.catch(() => {});
    return next;
  };

  // Drafts save themselves a moment after the last change. A published post is
  // only changed on purpose. A new one needs a title first: it names the file.
  const auto =
    draft &&
    !stuck &&
    live.online &&
    !!title.trim() &&
    !!slug &&
    !!date &&
    (!isNew || !!body.trim());
  // A new post stopped by an address that's taken can go on with another.
  // biome-ignore lint/correctness/useExhaustiveDependencies: when the address changes
  useEffect(() => setStuck(false), [slug]);
  /** Leaving the title or address, which a new post waits for. */
  const [settled, setSettled] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: every change starts the wait again
  useEffect(() => {
    if (!dirty || !auto) return;
    const t = setTimeout(
      () => {
        const naming = [titleInput.current, document.getElementById("slug")];
        if (!isNew || !naming.includes(document.activeElement as HTMLInputElement)) save({}, true);
      },
      mine.current ? 900 : 5000
    );
    return () => clearTimeout(t);
  }, [dirty, auto, settled, isNew, slug, title, description, date, tagsText, cover, body]);

  const cycle = (by: 1 | -1) => {
    const i = MODES.findIndex((m) => m.id === mode);
    setMode(MODES[(i + by + MODES.length) % MODES.length]?.id ?? "split");
  };
  // Shortcuts that work anywhere; leaving with unsaved work asks first.
  const keys = useRef<Record<string, () => void>>({});
  keys.current = {
    s: () => save(),
    "/": () => setHelp((h) => !h),
    "\\": () => cycle(1),
    ".": () => setDetails((d) => !d),
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || document.querySelector("dialog.fb[open]"))
        return;
      const run = keys.current[e.key.toLowerCase()];
      if (!run) return;
      e.preventDefault();
      run();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [dirty]);

  // Unsaved work is also kept in this browser, in case the window or the server
  // goes away. It's dropped once saved, or thrown away on purpose.
  const keptAs = isNew ? "" : slug;
  useEffect(() => {
    if (!dirty) return;
    const t = setTimeout(
      () =>
        keep(keptAs, {
          slug,
          title,
          description,
          date,
          tagsText,
          draft,
          cover,
          body,
          at: Date.now(),
        }),
      400
    );
    return () => clearTimeout(t);
  }, [dirty, keptAs, slug, title, description, date, tagsText, draft, cover, body]);
  /** The post with unsaved work, by the name it's kept under. */
  const unsaved = useRef<string | null>(null);
  useEffect(() => {
    const name = dirty ? keptAs : null;
    if (unsaved.current !== null && unsaved.current !== name) forget(unsaved.current);
    unsaved.current = name;
    if (dirty) setBackup(null);
  }, [dirty, keptAs]);

  /** Ready to leave this post? A draft is saved on the way out. */
  const leave = async () => {
    if (!latest.current.dirty || (auto && (await save({}, true)))) return true;
    if (!window.confirm("Discard unsaved changes?")) return false;
    forget(keptAs);
    return true;
  };
  const fill = (d: Omit<Backup, "slug" | "at">) => {
    setTitle(d.title);
    setDescription(d.description);
    setDate(d.date);
    setTagsText(d.tagsText);
    setDraft(d.draft);
    setCover(d.cover);
    setBody(d.body);
  };
  const address = (s: string) =>
    window.history.replaceState(null, "", s ? `?post=${s}` : window.location.pathname);

  const blank = () => {
    visit.current++;
    setStuck(false);
    setSavedAt(0);
    slugTouched.current = false;
    placed.current = false;
    setSlug("");
    setIsNew(true);
    fill({
      title: "",
      description: "",
      date: today(),
      tagsText: "",
      draft: true,
      cover: "",
      body: "",
    });
    setDirty(false);
    setBackup(null);
    address("");
  };
  const newPost = async () => {
    if (!(await leave())) return;
    blank();
    say("New post");
    setTimeout(() => titleInput.current?.focus(), 0);
  };

  const load = async (s: string) => {
    const r = await call(`/api/posts/${s}`);
    if (!r.ok) return say("Couldn't open that post.", true);
    const d = (await r.json()) as { meta: PostMeta; body: string };
    visit.current++;
    setStuck(false);
    setSavedAt(0);
    slugTouched.current = true;
    placed.current = false;
    const file = { ...d.meta, tagsText: d.meta.tags.join(", "), cover: d.meta.cover ?? "" };
    setSlug(s);
    setIsNew(false);
    fill({ ...file, body: d.body });
    setDirty(false);
    setStatus(null);
    address(s);
    for (const el of [area.current, reader.current]) el?.scrollTo({ top: 0 });
    const last = recall(s);
    const differs =
      last &&
      (["title", "description", "date", "tagsText", "draft", "cover"] as const).some(
        (k) => last[k] !== file[k]
      );
    setBackup(last && (differs || last.body !== d.body) ? last : null);
  };
  const openPost = async (s: string) => {
    if ((s !== slug || isNew) && (await leave())) load(s);
  };
  // The address says which post is open, so reloading (or a link) comes back to it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, on arrival
  useEffect(() => {
    const s = new URLSearchParams(window.location.search).get("post");
    if (s) load(s);
    else setBackup(recall(""));
  }, []);
  const restore = () => {
    if (!backup) return;
    fill(backup);
    if (isNew) setSlug(backup.slug);
    setDirty(true);
    setBackup(null);
    say("Brought back your unsaved changes");
  };

  const remove = async () => {
    if (isNew || !window.confirm(`Delete “${title}”? Its images stay in public/blog/${slug}/.`))
      return;
    // Nothing may save it back again.
    flushSync(() => setDirty(false));
    await queue.current;
    await call(`/api/posts/${slug}?by=${live.id}`, { method: "DELETE" });
    forget(slug);
    setDetails(false);
    await refreshList();
    blank();
    say(`Deleted ${slug}.md`);
  };

  /* ---- editing ------------------------------------------------------ */
  /** Shows `next` as the source, typed in rather than set, so that the browser's
   *  own undo covers it like anything else. */
  const typeIn = (next: string, start: number, end: number) => {
    const ta = area.current;
    if (!ta) return;
    ta.focus({ preventScroll: true });
    placed.current = true;
    if (document.activeElement === ta) {
      const x = diff(ta.value, next);
      ta.setSelectionRange(x.at, x.at + x.del);
      if (x.ins) document.execCommand("insertText", false, x.ins);
      else if (x.del) document.execCommand("delete");
    }
    // Not possible (it's hidden, or the browser won't): just put it there.
    if (ta.value !== next)
      flushSync(() => {
        setBody(edited(view, next, start, known.current).body);
        touch();
      });
    ta.setSelectionRange(start, end);
  };
  const spot = (): [number, number] => {
    const ta = area.current;
    return placed.current && ta
      ? [ta.selectionStart, ta.selectionEnd]
      : [view.text.trimEnd().length, view.text.length];
  };
  const edit = (fn: (text: string, start: number, end: number) => Edit) => {
    const e = fn(view.text, ...spot());
    typeIn(e.text, e.start, e.end);
  };
  /** The same for an edit to the post itself, with its figures written out. */
  const editBody = (fn: (text: string, start: number, end: number) => Edit) => {
    const [from, to] = spot();
    const e = fn(body, toBody(view, from), toBody(view, to));
    const next = show(e.text);
    for (const [chip, fence] of next.fences) known.current.set(chip, fence);
    if (next.text === view.text) {
      setBody(e.text);
      touch();
    } else typeIn(next.text, toView(next, e.start), toView(next, e.end));
  };
  const onType = (ta: HTMLTextAreaElement) => {
    const typed = ta.value;
    const e = edited(view, typed, ta.selectionStart, known.current);
    const now = show(e.body);
    flushSync(() => {
      setBody(e.body);
      if (e.body !== body) touch();
    });
    // Only when what was typed isn't what's shown: the browser has it right otherwise.
    // Straight away, or the next key would land at the end of the text.
    if (now.text !== typed) {
      if (ta.value !== now.text) ta.value = now.text;
      const at = toView(now, e.cursor);
      ta.setSelectionRange(at, at);
    }
  };
  /** From the toolbar, a shortcut, or the `/` menu (which leaves its `/` behind). */
  const onTool = (tool: Tool, slashFrom?: number) => {
    setMore(false);
    const { run } = tool;
    if (run === "image" || run === "figure") {
      if (slashFrom !== undefined)
        edit((t, _s, e) => ({
          text: t.slice(0, slashFrom) + t.slice(e),
          start: slashFrom,
          end: slashFrom,
        }));
      if (run === "image") bodyFile.current?.click();
      else openFigure(placed.current ? toBody(view, area.current?.selectionStart ?? 0) : -1);
      return;
    }
    edit((t, s, e) =>
      slashFrom === undefined
        ? run(t, s, e)
        : run(t.slice(0, slashFrom) + t.slice(e), slashFrom, slashFrom)
    );
  };
  const goTo = (at: number) => {
    if (mode === "read") flushSync(() => setMode("split"));
    const ta = area.current;
    if (!ta) return;
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(at, at);
    sync.jump(at);
  };
  const fix = (c: Check) => {
    if (c.field === "title") titleInput.current?.focus();
    else if (c.field === "description") descriptionInput.current?.focus();
    else if (c.field) document.getElementById(c.field)?.focus();
    else goTo(toView(view, c.at ?? 0));
  };

  /* ---- images ------------------------------------------------------ */
  const ensureSlug = () => {
    if (slug) return slug;
    const guess = slugify(title);
    if (!guess) {
      say("Set a title or slug first: images are filed under the post's slug.", true);
      return null;
    }
    setSlug(guess);
    return guess;
  };

  const upload = async (file: File, forSlug: string) => {
    const r = await call(`/api/upload?slug=${forSlug}&name=${encodeURIComponent(file.name)}`, {
      method: "POST",
      body: file,
    });
    const d = (await r.json().catch(() => ({}))) as { url?: string; name?: string; error?: string };
    if (!r.ok || !d.url) throw new Error(d.error ?? "Upload failed.");
    return { url: d.url, name: d.name ?? file.name };
  };

  const addImages = async (files: File[]) => {
    const imgs = files.filter(
      (f) => f.type.startsWith("image/") || /\.(png|jpe?g|gif|webp|avif|svg)$/i.test(f.name)
    );
    if (!imgs.length) return;
    const s = ensureSlug();
    if (!s) return;
    say(`Uploading ${imgs.length} image${imgs.length > 1 ? "s" : ""}…`);
    try {
      const done: { url: string; name: string }[] = [];
      for (const f of imgs) done.push(await upload(f, s));
      const md = done.map((d) => `![${altFromFilename(d.name)}](${d.url})`).join("\n\n");
      // Select the first alt text so it can be replaced straight away.
      edit((t, st, en) =>
        insertBlock(t, st, en, md, 2, altFromFilename(done[0]?.name ?? "").length)
      );
      say(`Added ${done.map((d) => d.name).join(", ")} to public/blog/${s}/`);
      refreshImages(s);
    } catch (e) {
      say((e as Error).message, true);
    }
  };

  /* ---- figures ----------------------------------------------------- */
  /** Opens the builder on the figure at `pos` in the source, or a new one. */
  const openFigure = (pos: number) => {
    const found = figureAt(body, pos);
    if (found && !found.figure)
      return say("That figure's data isn't valid JSON. Fix it in the source, or delete it.", true);
    build({ figure: found?.figure ?? null, range: found ? [found.start, found.end] : null });
  };
  const insertFigure = (f: Figure) => {
    const range = building?.range;
    // Closed for good first: the text can't take the focus from under a dialog.
    flushSync(() => build(null));
    editBody((t, s, e) =>
      range
        ? {
            text: t.slice(0, range[0]) + toFence(f) + t.slice(range[1]),
            start: range[0],
            end: range[0],
          }
        : insertBlock(t, s, e, toFence(f))
    );
    say(
      range
        ? `Figure updated${draft ? "" : ". Save the post to keep it."}`
        : `Figure added${draft ? "" : ". Save the post to keep it."}`
    );
  };
  const canvasReady = async () => {
    for (let i = 0; i < 40 && !builder.current; i++) await new Promise((ok) => setTimeout(ok, 25));
    if (!builder.current) throw new Error("The figure builder didn't open.");
  };
  const agentTools = useAgentTools({
    post: () => ({
      slug,
      title,
      markdown: body,
      figures: figuresIn(body).flatMap((x) => (x.figure ? [x.figure] : [])),
    }),
    canvas: () => builder.current?.figure() ?? null,
    show: async (f) => {
      if (builder.current) builder.current.show(f);
      else build({ figure: f, range: null, unsaved: true });
      await canvasReady();
      // Let it be painted, so a screenshot straight after shows it.
      await new Promise((ok) => setTimeout(ok, 50));
    },
    open: async (index) => {
      const x = figuresIn(body).filter((y) => y.figure)[index];
      if (x) build({ figure: x.figure, range: [x.start, x.end] });
      await canvasReady();
    },
    insert: () => {
      const f = builder.current?.figure();
      if (f) insertFigure(f);
    },
  });
  const uploadForFigure = async (file: File) => {
    const s = ensureSlug();
    if (!s) return null;
    try {
      const { url } = await upload(file, s);
      refreshImages(s);
      return url;
    } catch (e) {
      say((e as Error).message, true);
      return null;
    }
  };

  const addCover = async (file: File | undefined) => {
    if (!file) return false;
    const s = ensureSlug();
    if (!s) return false;
    try {
      const { url } = await upload(file, s);
      setCover(url);
      touch();
      say(`Cover set to ${url}`);
      refreshImages(s);
      return true;
    } catch (e) {
      say((e as Error).message, true);
      return false;
    }
  };

  const viewUrl = draft
    ? `http://localhost:3000/blog/${slug}`
    : `https://www.adammyoung.com/blog/${slug}`;
  const cmd = useCmd();
  const button = (t: Tool) => (
    <button
      key={t.id}
      type="button"
      className={`ed-tool${t.id === "figure" ? " ed-tool--figure" : ""}`}
      aria-label={t.name}
      title={t.key ? `${t.name} (${cmd}${t.key})` : t.name}
      // The text keeps its selection.
      onPointerDown={(e) => e.preventDefault()}
      onClick={() => onTool(t)}
    >
      <Icon name={t.icon} />
      {t.id === "figure" || t.id === "image" ? (
        <span>{t.id === "image" ? "Image" : t.name}</span>
      ) : null}
    </button>
  );
  const group = (g: Tool["group"]) => TOOLS.filter((t) => t.group === g).map(button);
  const list = (label: string, items: ListItem[]) =>
    items.length ? (
      <section>
        <h2>{label}</h2>
        <ul aria-label={label}>
          {items.map((p) => (
            <li key={p.slug}>
              <button
                type="button"
                className="ed__post"
                aria-current={p.slug === slug && !isNew}
                onClick={() => openPost(p.slug)}
              >
                {p.title}
                <small>
                  {p.date ? shortDate(p.date) : "no date"}
                  {live.elsewhere.has(p.slug) ? " · open elsewhere" : ""}
                  {p.problems.length ? ` · ⚠ ${p.problems[0]}` : ""}
                </small>
              </button>
            </li>
          ))}
        </ul>
      </section>
    ) : null;

  return (
    <div className="ed" data-side={side} data-mode={mode}>
      <aside className="ed__side" aria-label="Posts and outline" inert={!side}>
        <button type="button" className="ed__btn ed__btn--primary ed__btn--big" onClick={newPost}>
          + New post
        </button>
        <nav className="ed__posts">
          {list(
            "Drafts",
            posts.filter((p) => p.draft)
          )}
          {list(
            "Published",
            posts.filter((p) => !p.draft)
          )}
          {posts.length === 0 ? <p className="ed__sub">No posts yet.</p> : null}
        </nav>
        {outline.length ? (
          <nav className="ed-outline" aria-label="Outline">
            <h2>In this post</h2>
            <ul>
              {outline.map((h, i) => (
                <li key={h.at}>
                  <button
                    type="button"
                    data-level={h.level}
                    aria-current={i === sync.active}
                    onClick={() => goTo(h.at)}
                  >
                    {h.text}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
        <footer>
          {agentTools ? (
            <p className="ed__sub">🤖 {agentTools} figure tools ready for an agent</p>
          ) : null}
          {live.others ? (
            <p className="ed__sub">
              🔗 In sync with {live.others} other window{live.others > 1 ? "s" : ""}
            </p>
          ) : null}
        </footer>
      </aside>

      <div className="ed__main">
        <header className="ed-top">
          <button
            type="button"
            className="ed-tool"
            aria-label={side ? "Hide the sidebar" : "Show the sidebar"}
            aria-expanded={side}
            onClick={() => setSide(!side)}
          >
            <Icon name="menu" />
          </button>
          <input
            ref={titleInput}
            className="ed-title"
            value={title}
            aria-label="Title"
            placeholder="Title"
            onChange={(e) => {
              setTitle(e.target.value);
              if (isNew && !slugTouched.current) setSlug(slugify(e.target.value));
              touch();
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              e.preventDefault();
              area.current?.focus();
            }}
            onBlur={() => setSettled((n) => n + 1)}
          />
          <span className="ed-state" data-dirty={dirty && !auto}>
            <b data-draft={draft}>{draft ? "Draft" : "Published"}</b>
            {!dirty
              ? isNew
                ? ""
                : `Saved${savedAt ? ` ${clock(savedAt)}` : ""}`
              : auto
                ? "Saving…"
                : draft && !title.trim()
                  ? "Add a title to save"
                  : "Not saved"}
          </span>
          <fieldset className="ed-modes" aria-label="View">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={mode === m.id}
                aria-label={m.name}
                title={`${m.title} (${cmd}\\)`}
                onClick={() => setMode(m.id)}
              >
                <Icon name={m.icon} />
                <span>{m.name}</span>
              </button>
            ))}
          </fieldset>
          {isNew ? null : (
            <a
              className="ed-tool"
              href={viewUrl}
              target="_blank"
              rel="noreferrer"
              aria-label="Open on the blog"
              title={
                draft
                  ? "Open on your local site (needs yarn dev running)"
                  : "Open on the live site (shows what was last pushed)"
              }
            >
              <Icon name="open" />
            </a>
          )}
          <button
            type="button"
            className="ed__btn ed__btn--big"
            aria-expanded={details}
            title={`Description, tags, cover and publishing (${cmd}.)`}
            onClick={() => setDetails(!details)}
          >
            {draft ? "Details & publish" : "Details"}
            {todo.some((c) => !c.ok) ? <i className="ed-dot" aria-hidden="true" /> : null}
          </button>
          <button
            type="button"
            className={`ed__btn ed__btn--big${dirty && !auto ? " ed__btn--primary" : ""}`}
            title={draft ? `Drafts save themselves. ${cmd}S saves now.` : `${cmd}S`}
            onClick={() => save()}
          >
            Save{dirty && !auto ? " •" : ""}
          </button>
        </header>

        {!live.online ? (
          <p className="ed-banner ed-banner--err" role="alert">
            The editor's server isn't answering. Keep writing: your work is kept in this browser,
            and you can save when it's back.
          </p>
        ) : null}
        {backup && !dirty ? (
          <p className="ed-banner" role="status">
            {isNew
              ? `You were writing ${backup.title ? `“${backup.title}”` : "a new post"} at ${clock(backup.at)} and didn't save it.`
              : `You have changes to this post from ${clock(backup.at)} that weren't saved.`}
            <button type="button" className="ed__btn ed__btn--primary" onClick={restore}>
              Bring them back
            </button>
            <button
              type="button"
              className="ed__btn"
              onClick={() => {
                forget(keptAs);
                setBackup(null);
              }}
            >
              Throw away
            </button>
          </p>
        ) : null}

        <div className="ed-bar" role="toolbar" aria-label="Formatting" hidden={mode === "read"}>
          {group("text")}
          <hr />
          {group("lists")}
          <hr />
          {group("add")}
          <div className="ed-more">
            <button
              type="button"
              className="ed-tool"
              aria-label="More"
              aria-expanded={more}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => setMore(!more)}
            >
              <Icon name="more" />
            </button>
            {more ? (
              <div className="ed-more__menu">
                {TOOLS.filter((t) => t.group === "more").map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => onTool(t)}
                  >
                    <Icon name={t.icon} />
                    {t.name}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <span className="ed__spacer" />
          {showCode || view.chips.length ? (
            <button
              type="button"
              className="ed-link"
              title="Show each figure's data in the source, or fold it to one line"
              aria-pressed={showCode}
              onClick={() => setShowCode(!showCode)}
            >
              {showCode ? "Fold figures" : "Figure code"}
            </button>
          ) : null}
        </div>

        <div className="ed__panes">
          <SourcePane
            ref={source}
            area={area}
            view={view}
            onType={onType}
            edit={edit}
            onTool={onTool}
            onFigure={(c) => openFigure(c.bodyStart)}
            onImages={addImages}
            onFocus={() => {
              placed.current = true;
              setMore(false);
            }}
            onScroll={sync.onSource}
          />
          <section
            ref={reader}
            className="ed__preview blog-surface"
            // It scrolls, so the keyboard has to reach it.
            tabIndex={0}
            aria-label="Preview"
            onScroll={sync.onReader}
            onKeyDown={(e) => {
              const fig = (e.target as HTMLElement).closest<HTMLElement>(".fig");
              if (e.key === "Enter" && fig?.dataset.at)
                openFigure(Number(fig.dataset.at.split("-")[0]));
            }}
            onClick={(e) => {
              const fig = (e.target as HTMLElement).closest<HTMLElement>(".fig");
              if (fig?.dataset.at) return openFigure(Number(fig.dataset.at.split("-")[0]));
              const a = (e.target as HTMLElement).closest("a");
              const href = a?.getAttribute("href") ?? "";
              if (a && !href.startsWith("#") && a.target !== "_blank") e.preventDefault();
            }}
          >
            <div className="blog-wrap">
              <main className="blog-main">
                <PostArticle
                  meta={meta}
                  html={preview.html}
                  readingMinutes={preview.readingMinutes}
                />
              </main>
            </div>
          </section>
          {details ? (
            <Details
              title={title}
              slug={slug}
              isNew={isNew}
              description={description}
              date={date}
              tagsText={tagsText}
              draft={draft}
              cover={cover}
              images={images}
              knownTags={knownTags}
              checks={todo}
              descriptionRef={descriptionInput}
              onSlug={(s) => {
                slugTouched.current = true;
                setSlug(s);
                touch();
              }}
              onSlugDone={() => setSettled((n) => n + 1)}
              onDescription={(s) => {
                setDescription(s);
                touch();
              }}
              onDate={(s) => {
                setDate(s);
                touch();
              }}
              onTags={(s) => {
                setTagsText(s);
                touch();
              }}
              onCover={(s) => {
                setCover(s);
                touch();
              }}
              onUploadCover={() => coverFile.current?.click()}
              onBuildCover={() => setCovering(true)}
              onFix={fix}
              onPublish={() => save({ draft: false })}
              onUnpublish={() => save({ draft: true })}
              onDelete={remove}
              onClose={() => setDetails(false)}
            />
          ) : null}
        </div>

        <footer className="ed-foot">
          <span>
            {preview.words.toLocaleString("en-GB")} word{preview.words === 1 ? "" : "s"} ·{" "}
            {preview.readingMinutes} min read
          </span>
          <span className={`ed__status${status?.error ? " ed__status--err" : ""}`} role="status">
            {status?.text}
          </span>
          <button type="button" className="ed-link" title={`${cmd}/`} onClick={() => setHelp(true)}>
            Shortcuts
          </button>
        </footer>
      </div>

      <input
        ref={bodyFile}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          addImages([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
      <input
        ref={coverFile}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          addCover(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {help ? <Help cmd={cmd} onClose={() => setHelp(false)} /> : null}
      {covering ? (
        <CoverBuilder
          title={title}
          tags={tagsText}
          description={description}
          slug={slug}
          current={cover}
          onUse={addCover}
          onClose={() => setCovering(false)}
        />
      ) : null}
      {building ? (
        <FigureBuilder
          ref={builder}
          initial={building.figure}
          unsaved={building.unsaved}
          touched={building.touched}
          images={images}
          onUpload={uploadForFigure}
          onDone={insertFigure}
          onChange={setCanvas}
          onClose={() => build(null)}
        />
      ) : null}
    </div>
  );
}

const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

/** ⌘ or Ctrl+, whichever this keyboard has. */
function useCmd() {
  const [cmd, setCmd] = useState("Ctrl+");
  useEffect(() => {
    if (isMac()) setCmd("⌘");
  }, []);
  return cmd;
}
