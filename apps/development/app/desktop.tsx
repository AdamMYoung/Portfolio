"use client";

import { CrtScreen, CrtStage, FullscreenToggle, MotionToggle, useFullscreen } from "@portfolio/crt";
import { getTheme, setTheme, THEME_EVENT, THEMES } from "@portfolio/design-tokens";
import { insertCart } from "@portfolio/games/arcade/slot";
import {
  DesktopIcon,
  type MenuItem,
  StartMenu,
  Taskbar,
  useWindows,
  Window,
  WindowManagerProvider,
} from "@portfolio/ui";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSelectedLayoutSegment } from "next/navigation";
import {
  type ComponentType,
  type MouseEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { capture } from "./consent";
import { CookieSettingsButton } from "./cookie-banner";
import { type DesktopApi, DesktopContext } from "./desktop-context";
import { trackPointer } from "./glow";
import { Online } from "./online";
import { BLOG_ID, hasRoute, isBlogPath, panelAt, pathOf, titleOf } from "./routes";
import { findSecret, found, NONE, onSecret } from "./secrets";
import { SecretsLayer } from "./secrets-layer";
import { useShortcuts } from "./shortcuts";

const AppLoading = () => (
  <p className="pg-game__status" role="status">
    Loading…
  </p>
);

// Each easter egg is its own lazy chunk — nothing here touches the initial
// bundle (PixiJS included) until its window is opened.
const APPS: Record<string, ComponentType> = {
  snake: dynamic(() => import("@portfolio/games/snake"), { ssr: false, loading: AppLoading }),
  invaders: dynamic(() => import("@portfolio/games/space-invaders"), {
    ssr: false,
    loading: AppLoading,
  }),
  matrix: dynamic(() => import("@portfolio/games/matrix"), { ssr: false, loading: AppLoading }),
  hacker: dynamic(() => import("@portfolio/games/hacker"), { ssr: false, loading: AppLoading }),
  arcade: dynamic(() => import("./programs/arcade"), { ssr: false, loading: AppLoading }),
  browser: dynamic(() => import("./programs/browser"), { ssr: false, loading: AppLoading }),
  shortcuts: dynamic(() => import("./programs/shortcuts"), { ssr: false, loading: AppLoading }),
  trophies: dynamic(() => import("./programs/trophies"), { ssr: false, loading: AppLoading }),
  // The built-in programs: lazy too, so none of them is in the first load.
  terminal: dynamic(() => import("./programs/terminal"), { ssr: false, loading: AppLoading }),
  notepad: dynamic(() => import("./programs/notepad"), { ssr: false, loading: AppLoading }),
  paint: dynamic(() => import("./programs/paint"), { ssr: false, loading: AppLoading }),
  calculator: dynamic(() => import("./programs/calculator"), { ssr: false, loading: AppLoading }),
  oracle: dynamic(() => import("./programs/oracle"), { ssr: false, loading: AppLoading }),
  display: dynamic(() => import("./programs/display"), { ssr: false, loading: AppLoading }),
};

export type Panel = {
  id: string;
  title: string;
  icon: string;
  /** Static content (Server Component). */
  node?: ReactNode;
  /** Lazy client app keyed into APPS. */
  app?: keyof typeof APPS;
  /** Which desktop icon column: portfolio (left) vs diversions (right). */
  side?: "left" | "right";
  /** Where it sits in the start menu. Default: the column it is in. */
  group?: "portfolio" | "diversions" | "programs";
  /** Set false for a start-menu-only program (no desktop icon). */
  desktop?: boolean;
  /** Window body without padding or the light plastic (terminal, editor…). */
  bare?: boolean;
  /** Dark body instead of plastic, padding kept (the games). */
  dark?: boolean;
  /** Not in the start menu until something hidden has been found. */
  secret?: boolean;
  /** Other names the terminal's `open` accepts. */
  aliases?: string[];
  width?: number;
  height?: number;
  modal?: boolean;
  /** Hide the icon and window on touch-only devices (no real keyboard/mouse). */
  disableOnTouch?: boolean;
};

/** Lives in the root layout, so it (and every open window) survives moving
 *  between pages. `children` is the current page: the blog's pages show inside
 *  the Blog window, the others only carry an h1 and the no-JS fallback. */
export function Desktop({ panels, children }: { panels: Panel[]; children: ReactNode }) {
  const pathname = usePathname();
  // Which window the URL we arrived on asks for; later changes are useUrlSync's.
  const [firstId] = useState(() => panelAt(pathname));
  const first = panels.find((p) => p.id === firstId);
  const segment = useSelectedLayoutSegment();
  const onBlog = segment === BLOG_ID;
  const { fullscreen, toggle } = useFullscreen(true);

  // Not one of ours: a 404, shown as a plain page.
  if (!first || segment === "/_not-found") return children;

  const toggleFullscreen = () => {
    toggle();
    capture("fullscreen_toggled", { on: !fullscreen });
  };

  return (
    <main>
      {onBlog ? null : children}
      <CrtStage
        fullscreen={fullscreen}
        controls={
          <>
            <FullscreenToggle fullscreen={fullscreen} onToggle={toggleFullscreen} />
            <MotionToggle />
            <CookieSettingsButton />
          </>
        }
      >
        <CrtScreen label="Portfolio desktop" badge="AY//OS 1.0">
          <WindowManagerProvider
            // A link straight to something is there to be read, so it fills the
            // desktop. "/" is the desktop itself, with About as a window on it.
            initialOpen={[
              {
                id: first.id,
                title: first.title,
                icon: first.icon,
                maximized: pathOf(first.id) !== "/",
              },
            ]}
          >
            <DesktopInner
              panels={panels}
              fullscreen={fullscreen}
              toggleFullscreen={toggleFullscreen}
              blog={onBlog ? children : null}
            />
          </WindowManagerProvider>
        </CrtScreen>
      </CrtStage>
    </main>
  );
}

const subscribeTheme = (cb: () => void) => {
  window.addEventListener(THEME_EVENT, cb);
  return () => window.removeEventListener(THEME_EVENT, cb);
};

function IconColumn({
  panels,
  label,
  className,
  onOpen,
}: {
  panels: Panel[];
  label: string;
  className?: string;
  onOpen: (p: Panel) => void;
}) {
  return (
    <ul className={`rd-desktop__icons${className ? ` ${className}` : ""}`} aria-label={label}>
      {panels.map((p) => (
        <li key={p.id} className={p.disableOnTouch ? "rd-desktop__icon--touch-hide" : undefined}>
          <DesktopIcon icon={p.icon} label={p.title} onOpen={() => onOpen(p)} />
        </li>
      ))}
    </ul>
  );
}

/** Two-way sync between the window stack and the address bar.
 *
 *  Outward: the focused window owns the URL, written with the native History
 *  API rather than `router.push` — a real navigation would re-render the route
 *  and throw away every other open window.
 *  Inward: back/forward opens whatever panel that URL names.
 *
 *  The blog is the exception: its content is real pages, so opening it is a
 *  real (client-side) navigation. The desktop is in the root layout and so
 *  isn't touched by it. `onBlog` is whether a blog page is the one mounted. */
function useUrlSync(
  focusedId: string | null,
  onBlog: boolean,
  open: (id: string) => void,
  close: (id: string) => void,
  /** A blog page to land on next time the Blog window takes the focus. */
  wanted: RefObject<string | null>
) {
  const router = useRouter();
  const openRef = useRef(open);
  openRef.current = open;
  /** The post being read when another window took the focus. */
  const reading = useRef({ path: pathOf(BLOG_ID), title: titleOf(BLOG_ID) });

  useEffect(() => {
    const id = focusedId ?? "about";
    const here = window.location.pathname;
    if (id === BLOG_ID) {
      const to = wanted.current;
      wanted.current = null;
      if (to && to !== here) {
        router.push(to, { scroll: false });
        return;
      }
      if (isBlogPath(here)) {
        // Back onto the post that was left open: no navigation, so no new title.
        if (here === reading.current.path) document.title = reading.current.title;
        return;
      }
      if (onBlog) {
        // Still mounted behind another window: only the address changes.
        window.history.pushState(null, "", reading.current.path);
        document.title = reading.current.title;
      } else {
        router.push(pathOf(BLOG_ID), { scroll: false });
      }
      return;
    }
    // Programs (terminal, paint…) have no URL: leave the address bar on
    // whatever page it was on rather than pointing it at "/".
    if (!hasRoute(id)) return;
    if (onBlog && isBlogPath(here)) reading.current = { path: here, title: document.title };
    const path = pathOf(id);
    // Pushed only when the focused window and the address bar disagree; the
    // title is set either way, since arriving via popstate leaves the path
    // already correct but the title still that of the previous panel.
    if (here !== path) window.history.pushState(null, "", path);
    document.title = titleOf(id);
  }, [focusedId, onBlog, router, wanted]);

  // Back out of the blog altogether and its page is unmounted: close its window.
  const wasOnBlog = useRef(onBlog);
  useEffect(() => {
    if (wasOnBlog.current && !onBlog) close(BLOG_ID);
    wasOnBlog.current = onBlog;
  }, [onBlog, close]);

  useEffect(() => {
    const onPop = () => {
      const id = panelAt(window.location.pathname);
      if (id) openRef.current(id);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
}

/** The body of a window that is a page of the site (the blog and the MDX pages).
 *  Its links stay on the desktop: blog pages swap in place and links to other
 *  panels open their window, all without a reload. */
function PageView({
  children,
  onOpenPanel,
  onOpenPath,
}: {
  children: ReactNode;
  onOpenPanel: (id: string) => void;
  onOpenPath: (path: string) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  const shown = useRef(pathname);

  // A different post starts at its top. Coming back to the same one from
  // another window doesn't move it.
  useEffect(() => {
    if (!isBlogPath(pathname) || pathname === shown.current) return;
    shown.current = pathname;
    ref.current?.closest(".rd-window__body")?.scrollTo({ top: 0 });
  }, [pathname]);

  const onClickCapture = (e: MouseEvent) => {
    const a = (e.target as Element).closest("a");
    if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.origin !== window.location.origin || a.target === "_blank") return;
    if (a.hash && a.pathname === window.location.pathname) return;
    const id = panelAt(a.pathname);
    // Files under /blog (the feed, images) are ordinary links.
    if (!id || /\.\w+$/.test(a.pathname)) return;
    e.preventDefault();
    if (id !== BLOG_ID) onOpenPanel(id);
    else if (isBlogPath(window.location.pathname))
      router.push(a.pathname + a.hash, { scroll: false });
    else onOpenPath(a.pathname);
  };

  return (
    <div
      ref={ref}
      className="blog-window"
      onClickCapture={onClickCapture}
      onPointerMove={trackPointer}
    >
      {children ?? <AppLoading />}
    </div>
  );
}

const focusTitlebar = (id: string) =>
  setTimeout(() => {
    document.querySelector<HTMLElement>(`[data-window-id="${id}"] .rd-window__titlebar`)?.focus();
  }, 0);

function DesktopInner({
  panels,
  fullscreen,
  toggleFullscreen,
  blog,
}: {
  panels: Panel[];
  fullscreen: boolean;
  toggleFullscreen: () => void;
  /** The current blog page, or null when the page isn't one. */
  blog: ReactNode;
}) {
  const { open, close, focus, toggleMinimize, focusedId, isOpen, stack } = useWindows();
  const secrets = useSyncExternalStore(onSecret, found, () => NONE);
  const wantedPost = useRef<string | null>(null);
  const windings = useRef(0);
  const theme = useSyncExternalStore(subscribeTheme, getTheme, () => "synthwave");

  useUrlSync(
    focusedId,
    blog !== null,
    (id) => {
      const p = panels.find((w) => w.id === id);
      // Back to a blog window that's still open leaves it the size it is.
      const maximized = id === BLOG_ID && !isOpen(id);
      if (p) open({ id: p.id, title: p.title, icon: p.icon, maximized });
    },
    close,
    wantedPost
  );

  const openPanel = (p: Panel) => {
    // The blog is for reading: it always opens full size.
    open({ id: p.id, title: p.title, icon: p.icon, maximized: p.id === BLOG_ID });
    // A window that's already open doesn't re-run Window's focus-on-open, so
    // launching it again would leave a keyboard user stranded on the icon,
    // several tab stops short of the content they just asked for.
    // A timeout, not rAF: rAF is paused while the tab is hidden, so a window
    // opened in a backgrounded tab would never receive focus.
    focusTitlebar(p.id);
    capture("panel_opened", { panel_id: p.id, panel_title: p.title });
    if (p.app) {
      capture("game_launched", { game: p.app, game_title: p.title });
    }
  };

  const onDesktop = panels.filter((p) => p.desktop !== false);
  const left = onDesktop.filter((p) => (p.side ?? "left") === "left");
  const right = onDesktop.filter((p) => p.side === "right");

  const powerOff = () => document.querySelector<HTMLButtonElement>(".crt-power")?.click();

  const api: DesktopApi = {
    programs: panels.map((p) => ({ id: p.id, title: p.title, aliases: p.aliases })),
    openPanel: (id) => {
      const p = panels.find((w) => w.id === id);
      if (p) openPanel(p);
    },
    openPath: (path) => {
      const p = panels.find((w) => w.id === panelAt(path));
      if (!p) return;
      if (p.id === BLOG_ID) wantedPost.current = path;
      openPanel(p);
    },
    fullscreen,
    toggleFullscreen,
    powerOff,
  };

  useShortcuts({
    icons: left.map((p) => p.id),
    openPanel: api.openPanel,
    toggleFullscreen,
    focusedId,
    close,
    minimize: toggleMinimize,
    next: () => {
      const id = stack[0]?.id;
      if (!id || (stack.length === 1 && id === focusedId)) return;
      focus(id);
      focusTitlebar(id);
    },
  });

  // The clock tells the date when pressed. Seven presses do something else,
  // for anyone who has read the floppy (see secrets.ts).
  const windClock = () => {
    windings.current++;
    if (windings.current < 7 || !secrets.includes("floppy")) return;
    windings.current = 0;
    findSecret("nightdrive");
    insertCart("night-drive");
    api.openPanel("arcade");
  };

  const entry = (p: Panel): MenuItem => ({
    id: p.id,
    label: p.title,
    icon: p.icon,
    // Hidden on touch devices, like the desktop icon.
    className: p.disableOnTouch ? "rd-desktop__icon--touch-hide" : undefined,
    onSelect: () => openPanel(p),
  });
  const inGroup = (g: NonNullable<Panel["group"]>) =>
    panels.filter(
      (p) =>
        (!p.secret || secrets.length > 0) &&
        (p.group ?? (p.side === "right" ? "diversions" : "portfolio")) === g
    );
  const menu: MenuItem[] = [
    { id: "portfolio", label: "Portfolio", icon: "🗂️", children: inGroup("portfolio").map(entry) },
    { id: "programs", label: "Programs", icon: "💾", children: inGroup("programs").map(entry) },
    {
      id: "diversions",
      label: "Diversions",
      icon: "🎮",
      children: inGroup("diversions").map(entry),
    },
    { type: "separator", id: "sep-1" },
    {
      id: "themes",
      label: "Colour theme",
      icon: "🎨",
      children: THEMES.map((t) => ({
        id: `theme-${t.id}`,
        label: t.label,
        checked: t.id === theme,
        onSelect: () => {
          setTheme(t.id);
          capture("theme_changed", { theme: t.id });
        },
      })),
    },
    {
      id: "fullscreen",
      label: "Monitor view",
      icon: "🖥️",
      checked: !fullscreen,
      onSelect: toggleFullscreen,
    },
    {
      id: "shortcuts-menu",
      label: "Keyboard shortcuts",
      icon: "⌨️",
      hint: "Alt+/",
      onSelect: () => api.openPanel("shortcuts"),
    },
    { type: "separator", id: "sep-2" },
    { id: "shutdown", label: "Shut down…", icon: "⏻", onSelect: powerOff },
  ];

  return (
    <DesktopContext value={api}>
      <div className="rd-desktop">
        <div className="rd-desktop__surface" id="screen-content" tabIndex={-1}>
          <IconColumn panels={left} label="Portfolio" onOpen={openPanel} />
          <IconColumn
            panels={right}
            label="Diversions"
            className="rd-desktop__icons--right"
            onOpen={openPanel}
          />

          <p className="rd-desktop__prompt" aria-hidden="true">
            {"AY//OS ready"}
          </p>

          {panels.map((p) => {
            const App = p.app ? APPS[p.app] : null;
            return (
              <Window
                key={p.id}
                id={p.id}
                title={p.title}
                icon={p.icon}
                width={p.width}
                height={p.height}
                modal={p.modal}
                className={
                  [
                    p.disableOnTouch && "rd-window--touch-hide",
                    p.bare && "rd-window--bare",
                    p.dark && "rd-window--dark",
                  ]
                    .filter(Boolean)
                    .join(" ") || undefined
                }
              >
                {p.id === BLOG_ID ? (
                  <PageView onOpenPanel={api.openPanel} onOpenPath={api.openPath}>
                    {blog}
                  </PageView>
                ) : App ? (
                  <App />
                ) : (
                  <PageView onOpenPanel={api.openPanel} onOpenPath={api.openPath}>
                    {p.node}
                  </PageView>
                )}
              </Window>
            );
          })}
          <SecretsLayer onOpenPanel={api.openPanel} />
        </div>

        <Taskbar
          brand="AY//OS"
          start={<StartMenu items={menu} />}
          tray={<Online />}
          onClock={windClock}
        />
      </div>
    </DesktopContext>
  );
}
