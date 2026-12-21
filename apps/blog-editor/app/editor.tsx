"use client";

import { PostArticle } from "@portfolio/blog/article";
import type { Figure } from "@portfolio/blog/figure";
import type { PostMeta } from "@portfolio/blog/frontmatter";
import {
  type ClipboardEvent,
  type DragEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { altFromFilename, type Edit, insertBlock, prefixLines, slugify, wrap } from "@/lib/edit";
import { figureAt, figuresIn, toFence } from "@/lib/figure-ops";
import { useAgentTools } from "./figure/agent-tools";
import { type BuilderHandle, FigureBuilder } from "./figure/builder";

type ListItem = { slug: string; title: string; date: string; draft: boolean; problems: string[] };
type Preview = { html: string; readingMinutes: number };

const today = () => new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD, local time
const STARTER =
  "Write something here. Start your sections at `##`: the title is the page's `h1`.\n\n## A section\n\n";

const call = (url: string, init: RequestInit = {}) =>
  fetch(url, { ...init, headers: { "x-blog-editor": "1", ...init.headers } });

const splitTags = (s: string) => [
  ...new Set(
    s
      .split(",")
      .map((t) => t.trim().toLowerCase().replace(/\s+/g, "-"))
      .filter(Boolean)
  ),
];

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
  const [body, setBody] = useState(STARTER);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [preview, setPreview] = useState<Preview>({ html: "", readingMinutes: 1 });
  const [images, setImages] = useState<string[]>([]);
  const [dropping, setDropping] = useState(false);
  /** The figure being built: a new one, or the block at `range` in the source. */
  const [building, setBuilding] = useState<{
    figure: Figure | null;
    range: [number, number] | null;
    unsaved?: boolean;
  } | null>(null);
  const builder = useRef<BuilderHandle>(null);

  const area = useRef<HTMLTextAreaElement>(null);
  /** Has the cursor been put anywhere in this post yet? If not, add at the end. */
  const placed = useRef(false);
  const bodyFile = useRef<HTMLInputElement>(null);
  const coverFile = useRef<HTMLInputElement>(null);

  const tags = splitTags(tagsText);
  const meta: PostMeta = { title, description, date, tags, draft, cover: cover || null };

  const say = useCallback((text: string, error = false) => setStatus({ text, error }), []);
  const touch = () => setDirty(true);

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
        if (r.ok) {
          const d = (await r.json()) as { html: string; readingMinutes: number };
          setPreview({ html: d.html, readingMinutes: d.readingMinutes });
        }
      } catch {}
    }, 200);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [body]);

  const save = useCallback(async () => {
    if (!slug) return say("Give the post a slug (or a title) first.", true);
    say("Saving…");
    const r = await call(`/api/posts/${slug}${isNew ? "?create=1" : ""}`, {
      method: "PUT",
      body: JSON.stringify({
        meta: { title, description, date, tags: splitTags(tagsText), draft, cover },
        body,
      }),
    });
    if (!r.ok)
      return say(
        ((await r.json().catch(() => ({}))) as { error?: string }).error ?? "Save failed.",
        true
      );
    setIsNew(false);
    setDirty(false);
    say(`Saved content/blog/${slug}.md at ${new Date().toLocaleTimeString()}`);
    refreshList();
  }, [slug, isNew, title, description, date, tagsText, draft, cover, body, refreshList, say]);

  // Cmd/Ctrl+S saves; leaving with unsaved work asks first.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        save();
      }
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [save, dirty]);

  const confirmDiscard = () => !dirty || window.confirm("Discard unsaved changes?");

  const newPost = () => {
    if (!confirmDiscard()) return;
    slugTouched.current = false;
    placed.current = false;
    setSlug("");
    setIsNew(true);
    setTitle("");
    setDescription("");
    setDate(today());
    setTagsText("");
    setDraft(true);
    setCover("");
    setBody(STARTER);
    setDirty(false);
    say("New post. It saves as a draft until you untick “Draft”.");
  };

  const openPost = async (s: string) => {
    if (s === slug && !isNew) return;
    if (!confirmDiscard()) return;
    const r = await call(`/api/posts/${s}`);
    if (!r.ok) return say("Couldn't open that post.", true);
    const d = (await r.json()) as { meta: PostMeta; body: string };
    slugTouched.current = true;
    placed.current = false;
    setSlug(s);
    setIsNew(false);
    setTitle(d.meta.title);
    setDescription(d.meta.description);
    setDate(d.meta.date);
    setTagsText(d.meta.tags.join(", "));
    setDraft(d.meta.draft);
    setCover(d.meta.cover ?? "");
    setBody(d.body);
    setDirty(false);
    say(`Opened content/blog/${s}.md`);
  };

  const remove = async () => {
    if (
      isNew ||
      !window.confirm(`Delete content/blog/${slug}.md? Its images stay in public/blog/${slug}/.`)
    )
      return;
    await call(`/api/posts/${slug}`, { method: "DELETE" });
    setDirty(false);
    say(`Deleted ${slug}.md`);
    await refreshList();
    newPost();
  };

  /* ---- toolbar ---------------------------------------------------- */
  const applyEdit = (fn: (text: string, start: number, end: number) => Edit) => {
    const ta = area.current;
    if (!ta) return;
    const [from, to] = placed.current
      ? [ta.selectionStart, ta.selectionEnd]
      : [body.trimEnd().length, body.length];
    placed.current = true;
    const e = fn(body, from, to);
    setBody(e.text);
    touch();
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(e.start, e.end);
    });
  };

  const TOOLS: { label: string; title: string; run: () => void }[] = [
    {
      label: "H2",
      title: "Section heading",
      run: () => applyEdit((t, s, e) => prefixLines(t, s, e, "## ")),
    },
    {
      label: "H3",
      title: "Sub-heading",
      run: () => applyEdit((t, s, e) => prefixLines(t, s, e, "### ")),
    },
    {
      label: "B",
      title: "Bold",
      run: () => applyEdit((t, s, e) => wrap(t, s, e, "**", "**", "bold")),
    },
    {
      label: "I",
      title: "Italic",
      run: () => applyEdit((t, s, e) => wrap(t, s, e, "_", "_", "italic")),
    },
    {
      label: "S",
      title: "Strikethrough",
      run: () => applyEdit((t, s, e) => wrap(t, s, e, "~~", "~~", "struck")),
    },
    {
      label: "</>",
      title: "Inline code",
      run: () => applyEdit((t, s, e) => wrap(t, s, e, "`", "`", "code")),
    },
    { label: "Link", title: "Link", run: () => applyEdit((t, s, e) => linkEdit(t, s, e)) },
    {
      label: "• List",
      title: "Bulleted list",
      run: () => applyEdit((t, s, e) => prefixLines(t, s, e, "- ")),
    },
    {
      label: "1. List",
      title: "Numbered list",
      run: () => applyEdit((t, s, e) => prefixLines(t, s, e, (i) => `${i + 1}. `)),
    },
    {
      label: "☑ Tasks",
      title: "Task list",
      run: () => applyEdit((t, s, e) => prefixLines(t, s, e, "- [ ] ")),
    },
    {
      label: "❝ Quote",
      title: "Blockquote",
      run: () => applyEdit((t, s, e) => prefixLines(t, s, e, "> ")),
    },
    {
      label: "{ } Code",
      title: "Code block",
      run: () =>
        applyEdit((t, s, e) => {
          const sel = t.slice(s, e);
          return insertBlock(
            t,
            s,
            e,
            `\`\`\`ts\n${sel || "code"}\n\`\`\``,
            6,
            sel ? sel.length : 4
          );
        }),
    },
    {
      label: "Table",
      title: "Table",
      run: () =>
        applyEdit((t, s, e) =>
          insertBlock(
            t,
            s,
            e,
            "| Column | Column |\n| ------ | ------ |\n| Cell   | Cell   |\n",
            2,
            6
          )
        ),
    },
    {
      label: "― Rule",
      title: "Horizontal rule",
      run: () => applyEdit((t, s, e) => insertBlock(t, s, e, "---")),
    },
    {
      label: "Footnote",
      title: "Footnote",
      run: () =>
        applyEdit((t, _s, e) => {
          const n = (t.match(/\[\^\d+\]:/g)?.length ?? 0) + 1;
          const cited = `${t.slice(0, e)}[^${n}]${t.slice(e)}`;
          const text = `${cited.replace(/\s*$/, "")}\n\n[^${n}]: Footnote text.\n`;
          return { text, start: text.length - "Footnote text.\n".length, end: text.length - 1 };
        }),
    },
  ];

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
      applyEdit((t, st, en) =>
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
    setBuilding({ figure: found?.figure ?? null, range: found ? [found.start, found.end] : null });
  };
  const insertFigure = (f: Figure) => {
    const range = building?.range;
    setBuilding(null);
    applyEdit((t, s, e) =>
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
        ? "Figure updated. Save the post to keep it."
        : "Figure added. Save the post to keep it."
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
      else setBuilding({ figure: f, range: null, unsaved: true });
      await canvasReady();
      // Let it be painted, so a screenshot straight after shows it.
      await new Promise((ok) => setTimeout(ok, 50));
    },
    open: async (index) => {
      const x = figuresIn(body).filter((y) => y.figure)[index];
      if (x) setBuilding({ figure: x.figure, range: [x.start, x.end] });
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
    if (!file) return;
    const s = ensureSlug();
    if (!s) return;
    try {
      const { url } = await upload(file, s);
      setCover(url);
      touch();
      say(`Cover set to ${url}`);
      refreshImages(s);
    } catch (e) {
      say((e as Error).message, true);
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDropping(false);
    addImages([...e.dataTransfer.files]);
  };
  const onPaste = (e: ClipboardEvent) => {
    const files = [...e.clipboardData.files].filter((f) => f.type.startsWith("image/"));
    if (!files.length) return;
    e.preventDefault();
    addImages(
      files.map(
        (f) =>
          new File([f], `pasted-${Date.now()}.${f.type.split("/")[1] ?? "png"}`, { type: f.type })
      )
    );
  };

  return (
    <div className="ed">
      <aside className="ed__side">
        <h1 className="ed__brand">Blog editor</h1>
        <p className="ed__sub">Local only. Writes to apps/development.</p>
        {agentTools ? (
          <p className="ed__sub">🤖 {agentTools} figure tools ready for an agent</p>
        ) : null}
        <button type="button" className="ed__btn ed__btn--primary" onClick={newPost}>
          + New post
        </button>
        <ul className="ed__list" aria-label="Posts">
          {posts.map((p) => (
            <li key={p.slug}>
              <button
                type="button"
                className="ed__post"
                aria-current={p.slug === slug && !isNew}
                onClick={() => openPost(p.slug)}
              >
                {p.title}
                <small>
                  {p.date || "no date"}
                  {p.draft ? " · draft" : ""}
                  {p.problems.length ? ` · ⚠ ${p.problems[0]}` : ""}
                </small>
              </button>
            </li>
          ))}
          {posts.length === 0 ? <li className="ed__sub">No posts yet.</li> : null}
        </ul>
      </aside>

      <div className="ed__main">
        <form className="ed__meta" onSubmit={(e) => e.preventDefault()} aria-label="Post details">
          <label className="ed__field">
            Title
            <input
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (isNew && !slugTouched.current) setSlug(slugify(e.target.value));
                touch();
              }}
            />
          </label>
          <label className="ed__field">
            Slug (file name{isNew ? "" : ", locked"})
            <input
              value={slug}
              disabled={!isNew}
              onChange={(e) => {
                slugTouched.current = true;
                setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"));
                touch();
              }}
            />
          </label>
          <label className="ed__field">
            Date
            <input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                touch();
              }}
            />
          </label>
          <label className="ed__field">
            Tags (comma separated)
            <input
              value={tagsText}
              onChange={(e) => {
                setTagsText(e.target.value);
                touch();
              }}
            />
          </label>
          <label className="ed__check">
            <input
              type="checkbox"
              checked={draft}
              onChange={(e) => {
                setDraft(e.target.checked);
                touch();
              }}
            />
            Draft (hidden from the live site)
          </label>
          <div className="ed__field">
            <label htmlFor="cover">Cover image</label>
            <div className="ed__row">
              <select
                id="cover"
                value={cover}
                onChange={(e) => {
                  setCover(e.target.value);
                  touch();
                }}
              >
                <option value="">None</option>
                {cover && !images.includes(cover) ? <option value={cover}>{cover}</option> : null}
                {images.map((i) => (
                  <option key={i} value={i}>
                    {i}
                  </option>
                ))}
              </select>
              <button type="button" className="ed__btn" onClick={() => coverFile.current?.click()}>
                Upload…
              </button>
              <input
                ref={coverFile}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => addCover(e.target.files?.[0])}
              />
            </div>
          </div>
          <label className="ed__field ed__field--wide">
            Description (the search-result and social-card text, about 150 characters)
            <input
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                touch();
              }}
            />
            <span style={{ textTransform: "none", letterSpacing: 0 }}>
              {description.length} characters
            </span>
          </label>
        </form>

        <div className="ed__bar" role="toolbar" aria-label="Formatting">
          {TOOLS.map((t) => (
            <button
              key={t.label}
              type="button"
              className="ed__btn"
              title={t.title}
              aria-label={t.title}
              onClick={t.run}
            >
              {t.label}
            </button>
          ))}
          <button
            type="button"
            className="ed__btn"
            title="Insert image or GIF"
            onClick={() => bodyFile.current?.click()}
          >
            🖼 Image / GIF
          </button>
          <button
            type="button"
            className="ed__btn ed__btn--figure"
            title="Build a chart, diagram or illustration. With the cursor in a figure, edits it."
            onClick={() => openFigure(placed.current ? (area.current?.selectionStart ?? 0) : -1)}
          >
            📊 Figure
          </button>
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
          <span className="ed__spacer" />
          <span className={`ed__status${status?.error ? " ed__status--err" : ""}`} role="status">
            {status?.text ?? (dirty ? "Unsaved changes" : "")}
          </span>
          <button
            type="button"
            className="ed__btn ed__btn--danger"
            onClick={remove}
            disabled={isNew}
          >
            Delete
          </button>
          <button type="button" className="ed__btn ed__btn--primary" onClick={save}>
            Save{dirty ? " •" : ""}
          </button>
        </div>

        <div className="ed__panes">
          <textarea
            ref={area}
            className="ed__src"
            data-drop={dropping}
            value={body}
            aria-label="Markdown source. Drop or paste images here."
            spellCheck
            onChange={(e) => {
              setBody(e.target.value);
              touch();
            }}
            onFocus={() => {
              placed.current = true;
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDropping(true);
            }}
            onDragLeave={() => setDropping(false)}
            onDrop={onDrop}
            onPaste={onPaste}
          />
          <div className="ed__preview">
            <p className="ed__preview-label">Preview: exactly how the post will look</p>
            <div
              className="blog-surface"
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
            </div>
          </div>
        </div>
      </div>

      {building ? (
        <FigureBuilder
          ref={builder}
          initial={building.figure}
          unsaved={building.unsaved}
          images={images}
          onUpload={uploadForFigure}
          onDone={insertFigure}
          onClose={() => setBuilding(null)}
        />
      ) : null}
    </div>
  );
}

/** `[text](https://)` with the URL selected, or the selection turned into the link text. */
function linkEdit(text: string, start: number, end: number): Edit {
  const sel = text.slice(start, end) || "link text";
  const url = "https://";
  const out = `[${sel}](${url})`;
  const urlStart = start + sel.length + 3;
  return {
    text: text.slice(0, start) + out + text.slice(end),
    start: urlStart,
    end: urlStart + url.length,
  };
}
