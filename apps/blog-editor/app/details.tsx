"use client";

import { type RefObject, useState } from "react";
import { type Check, DESCRIPTION } from "@/lib/checks";
import { Icon } from "./icons";

export const splitTags = (s: string) => [
  ...new Set(
    s
      .split(",")
      .map((t) => t.trim().toLowerCase().replace(/\s+/g, "-"))
      .filter(Boolean)
  ),
];

function Tags({
  value,
  known,
  onChange,
}: {
  value: string;
  known: string[];
  onChange: (tagsText: string) => void;
}) {
  const [typed, setTyped] = useState("");
  const tags = splitTags(value);
  const add = (s: string) => {
    onChange(splitTags(`${value},${s}`).join(", "));
    setTyped("");
  };
  const ideas = known
    .filter((t) => !tags.includes(t) && t.includes(typed.trim().toLowerCase()))
    .slice(0, 8);
  return (
    <div className="ed-field">
      <label htmlFor="tags">Tags</label>
      <div className="ed-tags">
        {tags.map((t) => (
          <span key={t} className="ed-tag">
            #{t}
            <button
              type="button"
              aria-label={`Remove ${t}`}
              onClick={() => onChange(tags.filter((x) => x !== t).join(", "))}
            >
              <Icon name="close" />
            </button>
          </span>
        ))}
        <input
          id="tags"
          value={typed}
          placeholder={tags.length ? "Add another" : "Type one and press Enter"}
          onChange={(e) =>
            e.target.value.includes(",") ? add(e.target.value) : setTyped(e.target.value)
          }
          onBlur={() => typed.trim() && add(typed)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && typed.trim()) {
              e.preventDefault();
              add(typed);
            } else if (e.key === "Backspace" && !typed) onChange(tags.slice(0, -1).join(", "));
          }}
        />
      </div>
      {ideas.length ? (
        <p className="ed-ideas">
          <span>Used before:</span>
          {ideas.map((t) => (
            <button
              key={t}
              type="button"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => add(t)}
            >
              #{t}
            </button>
          ))}
        </p>
      ) : null}
    </div>
  );
}

type Props = {
  title: string;
  slug: string;
  isNew: boolean;
  description: string;
  date: string;
  tagsText: string;
  draft: boolean;
  cover: string;
  images: string[];
  knownTags: string[];
  checks: Check[];
  descriptionRef: RefObject<HTMLTextAreaElement | null>;
  onSlug: (s: string) => void;
  onSlugDone: () => void;
  onDescription: (s: string) => void;
  onDate: (s: string) => void;
  onTags: (s: string) => void;
  onCover: (s: string) => void;
  onUploadCover: () => void;
  onBuildCover: () => void;
  onFix: (c: Check) => void;
  onPublish: () => void;
  onUnpublish: () => void;
  onDelete: () => void;
  onClose: () => void;
};

/** Everything about a post that isn't its words. */
export function Details(p: Props) {
  const n = p.description.trim().length;
  const good = n >= DESCRIPTION.min && n <= DESCRIPTION.max;
  const todo = p.checks.filter((c) => !c.ok);
  return (
    <aside className="ed-details" aria-label="Post details">
      <header>
        <h2>Details</h2>
        <button type="button" className="ed-tool" aria-label="Close details" onClick={p.onClose}>
          <Icon name="close" />
        </button>
      </header>

      <div className="ed-field">
        <label htmlFor="description">Description</label>
        <textarea
          id="description"
          ref={p.descriptionRef}
          rows={4}
          value={p.description}
          placeholder="What's it about, in a sentence or two?"
          onChange={(e) => p.onDescription(e.target.value.replace(/\n+/g, " "))}
        />
        <p className="ed-hint" data-good={good}>
          <span
            className="ed-meter"
            style={{ "--n": Math.min(1, n / DESCRIPTION.max) } as React.CSSProperties}
          />
          {n} / {DESCRIPTION.max}
        </p>
      </div>

      <section className="ed-serp" aria-label="How it looks in search results">
        <p>adammyoung.com › blog › {p.slug || "…"}</p>
        <h3>{p.title || "Untitled post"} — Adam Young</h3>
        <p>
          {p.description.length > DESCRIPTION.max
            ? `${p.description.slice(0, DESCRIPTION.max - 1)}…`
            : p.description || "Your description shows here in search results and shared links."}
        </p>
      </section>

      <Tags value={p.tagsText} known={p.knownTags} onChange={p.onTags} />

      <div className="ed-field">
        <label htmlFor="cover">Cover image</label>
        {p.cover ? (
          // biome-ignore lint/performance/noImgElement: a local file, straight off the disk
          <img className="ed-cover" src={p.cover} alt="" />
        ) : null}
        <div className="ed-row">
          <select id="cover" value={p.cover} onChange={(e) => p.onCover(e.target.value)}>
            <option value="">None</option>
            {p.cover && !p.images.includes(p.cover) ? (
              <option value={p.cover}>{p.cover.split("/").at(-1)}</option>
            ) : null}
            {p.images.map((i) => (
              <option key={i} value={i}>
                {i.split("/").at(-1)}
              </option>
            ))}
          </select>
          <button type="button" className="ed__btn" onClick={p.onUploadCover}>
            Upload…
          </button>
        </div>
        <button type="button" className="ed__btn ed__btn--big" onClick={p.onBuildCover}>
          {p.cover ? "Open the cover builder…" : "Build a cover…"}
        </button>
      </div>

      <div className="ed-pair">
        <div className="ed-field">
          <label htmlFor="date">Date</label>
          <input id="date" type="date" value={p.date} onChange={(e) => p.onDate(e.target.value)} />
        </div>
        <div className="ed-field">
          <label htmlFor="slug">Address</label>
          <input
            id="slug"
            value={p.slug}
            disabled={!p.isNew}
            title={
              p.isNew ? "" : "Fixed once the post is saved, since its images are filed under it"
            }
            onBlur={p.onSlugDone}
            onChange={(e) => p.onSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
          />
        </div>
      </div>

      <section className="ed-ready">
        <h3>
          {todo.length ? `Before you publish: ${todo.length} to look at` : "Ready to publish"}
        </h3>
        <ul>
          {[...todo, ...p.checks.filter((c) => c.ok)].map((c) => (
            <li key={c.id} data-ok={c.ok}>
              {c.ok ? (
                <span className="ed-ready__row">
                  <Icon name="check" />
                  {c.label}
                </span>
              ) : (
                <button type="button" className="ed-ready__row" onClick={() => p.onFix(c)}>
                  <i aria-hidden="true" />
                  <span>
                    {c.label}
                    <small>{c.hint ?? "Missing"}</small>
                  </span>
                </button>
              )}
            </li>
          ))}
        </ul>
        {p.draft ? (
          <button
            type="button"
            className="ed__btn ed__btn--primary ed__btn--big"
            onClick={p.onPublish}
          >
            {todo.length ? "Publish anyway" : "Publish"}
          </button>
        ) : (
          <button type="button" className="ed__btn ed__btn--big" onClick={p.onUnpublish}>
            Move back to drafts
          </button>
        )}
        <p className="ed-hint">
          {p.draft
            ? "It goes live when you next commit and push. Until then, this draft saves itself."
            : "Published, so changes wait for you to press Save. They go live when you next commit and push."}
        </p>
      </section>

      {p.isNew ? null : (
        <button type="button" className="ed-delete" onClick={p.onDelete}>
          Delete this post…
        </button>
      )}
    </aside>
  );
}
