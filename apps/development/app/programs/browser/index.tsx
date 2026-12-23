"use client";

import "./browser.css";
import { insertCart } from "@portfolio/games/arcade/slot";
import { useWindows } from "@portfolio/ui";
import {
  type CSSProperties,
  type FormEvent,
  type MouseEvent,
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import { capture } from "../../consent";
import { useDesktop } from "../../desktop-context";
import { findSecret } from "../../secrets";
import { loadFiles } from "../../site-files";
import { onAddress, takeAddress } from "./address";
import {
  activeTab,
  HOME,
  MAX_TABS,
  openTabs,
  placeOf,
  resolve,
  SPEEDS,
  type Speed,
  speedOf,
  tabs,
  urlOf,
} from "./nav";
import { NotFound, Page, Refused, sourceOf, titleOfPage } from "./pages";

const BOOKMARKS = [
  { label: "Home", to: HOME },
  { label: "Adam's page", to: "http://geopages.ay/~adam" },
  { label: "Photos", to: "https://photography.adammyoung.com/" },
  { label: "ByHand", to: "https://byhand.studio/" },
  { label: "Guestbook", to: "http://guestbook.ay/" },
];

const LOOKS = [
  { id: "phosphor", label: "Phosphor" },
  { id: "256", label: "256 colours" },
  { id: "night", label: "Night" },
  { id: "true", label: "True colour" },
];

const PREFS = "ay-browser";
type Prefs = { speed: string; look: string };
const readPrefs = (): Prefs => {
  const base = { speed: "56k", look: "phosphor" };
  try {
    return { ...base, ...(JSON.parse(localStorage.getItem(PREFS) ?? "{}") as Partial<Prefs>) };
  } catch {
    return base;
  }
};

const isStill = () => document.documentElement.dataset.motion === "off";

/** Longest to wait for a framed site before showing whatever has arrived. */
const PATIENCE = 12_000;

/** One page load: connect, wait for the content, then show it a strip at a time.
 *  The content is there all along (and readable to a screen reader); only the
 *  picture of it is held back. */
function useModem(key: string, framed: boolean, speed: Speed) {
  const [state, setState] = useState<{ key: string; phase: "connect" | "transfer" | "done" }>({
    key: "",
    phase: "connect",
  });
  // A new address starts again, during render, so the old state never shows.
  if (state.key !== key) setState({ key, phase: "connect" });
  const [arrived, setArrived] = useState("");
  const { phase } = state;
  const seconds = speed.seconds;

  useEffect(() => {
    if (phase === "done") return;
    const slow = seconds > 0 && !isStill();
    const next = (to: "transfer" | "done", ms: number) =>
      setTimeout(() => setState((s) => (s.key === key ? { key, phase: to } : s)), ms);
    if (phase === "connect") {
      if (framed && arrived !== key) {
        const t = next(slow ? "transfer" : "done", PATIENCE);
        return () => clearTimeout(t);
      }
      const t = next(slow ? "transfer" : "done", slow ? 250 + seconds * 90 : 0);
      return () => clearTimeout(t);
    }
    const t = next("done", seconds * (framed ? 1000 : 550));
    return () => clearTimeout(t);
  }, [phase, key, framed, arrived, seconds]);

  return {
    phase,
    arrive: useCallback(() => setArrived(key), [key]),
    stop: useCallback(() => setState({ key, phase: "done" }), [key]),
  };
}

/** Nightscape Navigator: the web browser on the desktop. */
export default function Browser() {
  const desktop = useDesktop();
  const { focusedId } = useWindows();
  const [state, dispatch] = useReducer(tabs, undefined, () => openTabs(takeAddress() ?? HOME));
  const [prefs, setPrefs] = useState(readPrefs);
  const [files, setFiles] = useState<Record<string, string>>({});
  const [hover, setHover] = useState("");
  const tab = activeTab(state);
  const url = urlOf(tab);
  const place = placeOf(url);
  const framed = place.kind === "live" || place.kind === "archive";
  const speed = speedOf(prefs.speed);
  const loadKey = `${tab.id}:${tab.visit}`;
  const { phase, arrive, stop } = useModem(loadKey, framed, speed);
  const addressRef = useRef<HTMLInputElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const loading = phase !== "done";
  const inside = place.kind === "live" && place.self;

  const go = useCallback((to: string) => dispatch({ type: "go", url: resolve(to) }), []);

  useEffect(() => {
    let live = true;
    loadFiles().then((f) => {
      if (live) setFiles(f);
    });
    return () => {
      live = false;
    };
  }, []);

  // A project card or shortcut asked for a page while the browser was open.
  useEffect(
    () =>
      onAddress(() => {
        const to = takeAddress();
        if (to) go(to);
      }),
    [go]
  );

  // The address bar shows where you are until you type in it.
  useEffect(() => {
    if (addressRef.current) addressRef.current.value = url;
  }, [url]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new load starts at the top
  useEffect(() => {
    viewRef.current?.scrollTo({ top: 0 });
    setHover("");
  }, [loadKey]);

  useEffect(() => {
    if (inside) findSecret("inception");
  }, [inside]);

  // Only the sort of place is reported, never the address someone typed.
  useEffect(() => {
    capture("browser_page", { kind: place.kind });
  }, [place.kind]);

  const save = (p: Prefs) => {
    setPrefs(p);
    try {
      localStorage.setItem(PREFS, JSON.stringify(p));
    } catch {}
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    go(addressRef.current?.value ?? "");
    addressRef.current?.blur();
    viewRef.current?.focus();
  };

  const onPageClick = (e: MouseEvent) => {
    const el = (e.target as Element).closest<HTMLElement>("[data-to], [data-open], [data-cart]");
    if (!el) return;
    const { to, open, cart } = el.dataset;
    if (to) go(to);
    else if (open) desktop.openPath(open);
    else if (cart) {
      insertCart(cart);
      desktop.openPanel("arcade");
    }
  };
  const onHover = (target: EventTarget) => {
    const el = (target as Element).closest<HTMLElement>("[data-to], [data-open]");
    setHover(el?.dataset.to ?? (el?.dataset.open ? `www.adammyoung.com${el.dataset.open}` : ""));
  };

  const where = place.kind === "source" ? "this very page" : place.host;
  const status = hover
    ? hover
    : phase === "connect"
      ? `Connect: contacting ${where}…`
      : phase === "transfer"
        ? `Transferring data from ${where} (${speed.rate} KB/s)`
        : "Document: Done";
  const external =
    place.kind === "archive" ? url : place.kind === "live" && !place.self ? place.src : null;

  return (
    <div className="nv" data-loading={loading || undefined}>
      <div className="nv-tabs" role="tablist" aria-label="Browser tabs">
        {state.tabs.map((t) => {
          const on = t.id === tab.id;
          const title = titleOfPage(urlOf(t));
          return (
            <span key={t.id} role="none" className={`nv-tab${on ? " nv-tab--on" : ""}`}>
              <button
                type="button"
                role="tab"
                aria-selected={on}
                className="nv-tab__name"
                onClick={() => dispatch({ type: "pick", id: t.id })}
              >
                {title}
              </button>
              <button
                type="button"
                className="nv-tab__x"
                aria-label={`Close tab ${title}`}
                data-nv={on ? "close" : undefined}
                onClick={() => dispatch({ type: "close", id: t.id })}
              >
                ×
              </button>
            </span>
          );
        })}
        <button
          type="button"
          className="nv-tab__new"
          aria-label="New tab"
          data-nv="new"
          disabled={state.tabs.length >= MAX_TABS}
          onClick={() => dispatch({ type: "new" })}
        >
          +
        </button>
      </div>

      <form className="nv-bar" onSubmit={submit}>
        <button
          type="button"
          className="nv-btn"
          aria-label="Back"
          data-nv="back"
          disabled={tab.at === 0}
          onClick={() => dispatch({ type: "back" })}
        >
          ◀
        </button>
        <button
          type="button"
          className="nv-btn"
          aria-label="Forward"
          data-nv="forward"
          disabled={tab.at >= tab.stack.length - 1}
          onClick={() => dispatch({ type: "forward" })}
        >
          ▶
        </button>
        <button
          type="button"
          className="nv-btn"
          aria-label={loading ? "Stop" : "Reload"}
          data-nv="reload"
          onClick={() => (loading ? stop() : dispatch({ type: "reload" }))}
        >
          {loading ? "✕" : "↻"}
        </button>
        <button type="button" className="nv-btn" aria-label="Home page" onClick={() => go(HOME)}>
          ⌂
        </button>
        <input
          ref={addressRef}
          className="nv-address"
          aria-label="Address"
          data-nv="address"
          defaultValue={url}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={400}
          onFocus={(e) => e.currentTarget.select()}
          onKeyDown={(e) => {
            // Escape puts the address back; it doesn't close the window.
            if (e.key !== "Escape") return;
            e.stopPropagation();
            e.currentTarget.value = url;
            e.currentTarget.blur();
          }}
        />
        <button type="submit" className="nv-btn">
          Go
        </button>
        <span className="nv-throb" aria-hidden="true">
          N
        </span>
      </form>

      <div className="nv-marks">
        {BOOKMARKS.map((b) => (
          <button key={b.to} type="button" className="nv-mark" onClick={() => go(b.to)}>
            {b.label}
          </button>
        ))}
        {external ? (
          <a
            className="nv-mark nv-mark--out"
            href={external}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open in new tab ↗
          </a>
        ) : null}
      </div>

      {/* biome-ignore lint/a11y/useKeyWithClickEvents: it only catches clicks from the buttons in the page, which the keyboard presses too */}
      <div
        ref={viewRef}
        className="nv-view"
        data-phase={phase}
        data-look={framed && !inside ? prefs.look : undefined}
        style={{ "--nv-load": `${speed.seconds * (framed ? 1 : 0.55)}s` } as CSSProperties}
        tabIndex={-1}
        aria-busy={loading}
        onClick={onPageClick}
        onPointerOver={(e) => onHover(e.target)}
        onFocus={(e) => onHover(e.target)}
      >
        {framed ? (
          <>
            <iframe
              key={loadKey}
              className="nv-frame"
              src={place.src}
              title={place.host}
              // No top navigation: an old frame-buster can't take the desktop away.
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              referrerPolicy="no-referrer"
              onLoad={arrive}
            />
            {inside ? null : <span className="nv-tint" aria-hidden="true" />}
            {/* A frame swallows clicks, so the first one on a window behind
                others lands here and brings it forward. */}
            {focusedId === "browser" ? null : <span className="nv-shield" aria-hidden="true" />}
          </>
        ) : (
          <div key={loadKey} className="nv-doc">
            {place.kind === "source" ? (
              <pre className="nv-source">{sourceOf(place.of)}</pre>
            ) : place.kind === "refused" ? (
              <Refused host={place.host} href={place.href} />
            ) : place.kind === "page" ? (
              <Page host={place.host} path={place.path} query={place.query} files={files} go={go} />
            ) : (
              <NotFound what={url} />
            )}
          </div>
        )}
        {phase === "connect" ? <p className="nv-wait">{status}</p> : null}
      </div>

      <div className="nv-status">
        <span className="nv-status__text">{status}</span>
        <span className="sr-only" role="status">
          {loading ? `Loading ${where}` : `${titleOfPage(url)} loaded`}
        </span>
        <span className="nv-status__meter" aria-hidden="true">
          <i />
        </span>
        {framed && !inside ? (
          <label>
            <span className="sr-only">Colours</span>
            <select value={prefs.look} onChange={(e) => save({ ...prefs, look: e.target.value })}>
              {LOOKS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <button
            type="button"
            className="nv-mark"
            onClick={() => go(`view-source:${url}`)}
            disabled={place.kind === "source"}
          >
            View source
          </button>
        )}
        <label>
          <span className="sr-only">Connection</span>
          <select value={prefs.speed} onChange={(e) => save({ ...prefs, speed: e.target.value })}>
            {SPEEDS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* 256-colour mode: each channel snapped to a few levels. */}
      <svg width="0" height="0" className="nv-defs" aria-hidden="true">
        <filter id="nv-256" colorInterpolationFilters="sRGB">
          <feColorMatrix type="saturate" values="1.5" />
          <feComponentTransfer>
            <feFuncR type="discrete" tableValues="0 .2 .4 .6 .8 1" />
            <feFuncG type="discrete" tableValues="0 .2 .4 .6 .8 1" />
            <feFuncB type="discrete" tableValues="0 .33 .66 1" />
          </feComponentTransfer>
        </filter>
      </svg>
    </div>
  );
}
