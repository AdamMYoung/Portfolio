"use client";

import { CrtScreen, CrtStage, FullscreenToggle, MotionToggle, useFullscreen } from "@portfolio/crt";
import { getTheme, setTheme, THEME_EVENT, THEMES } from "@portfolio/design-tokens";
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
import { type ComponentType, type ReactNode, useEffect, useRef, useSyncExternalStore } from "react";
import { capture } from "./consent";
import { CookieSettingsButton } from "./cookie-banner";
import { type DesktopApi, DesktopContext } from "./desktop-context";
import { hasRoute, pathOf, routeOf, titleOf } from "./routes";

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
  /** Other names the terminal's `open` accepts. */
  aliases?: string[];
  width?: number;
  height?: number;
  modal?: boolean;
  /** Hide the icon and window on touch-only devices (no real keyboard/mouse). */
  disableOnTouch?: boolean;
};

export function Desktop({ panels, defaultOpen }: { panels: Panel[]; defaultOpen?: string }) {
  const first = panels.find((p) => p.id === defaultOpen);
  const { fullscreen, toggle } = useFullscreen();

  const toggleFullscreen = () => {
    toggle();
    capture("fullscreen_toggled", { on: !fullscreen });
  };

  return (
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
          initialOpen={first ? [{ id: first.id, title: first.title, icon: first.icon }] : []}
        >
          <DesktopInner
            panels={panels}
            fullscreen={fullscreen}
            toggleFullscreen={toggleFullscreen}
          />
        </WindowManagerProvider>
      </CrtScreen>
    </CrtStage>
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
  children,
}: {
  panels: Panel[];
  label: string;
  className?: string;
  onOpen: (p: Panel) => void;
  /** Extra icons after the panels' (e.g. links to other pages). */
  children?: ReactNode;
}) {
  return (
    <ul className={`rd-desktop__icons${className ? ` ${className}` : ""}`} aria-label={label}>
      {panels.map((p) => (
        <li key={p.id} className={p.disableOnTouch ? "rd-desktop__icon--touch-hide" : undefined}>
          <DesktopIcon icon={p.icon} label={p.title} onOpen={() => onOpen(p)} />
        </li>
      ))}
      {children}
    </ul>
  );
}

/** Two-way sync between the window stack and the address bar.
 *
 *  Outward: the focused window owns the URL, written with the native History
 *  API rather than `router.push` — a real navigation would re-render the route
 *  and throw away every other open window.
 *  Inward: back/forward opens whatever panel that URL names. */
function useUrlSync(focusedId: string | null, open: (id: string) => void) {
  const openRef = useRef(open);
  openRef.current = open;

  useEffect(() => {
    const id = focusedId ?? "about";
    // Programs (terminal, paint…) have no URL: leave the address bar on
    // whatever page it was on rather than pointing it at "/".
    if (!hasRoute(id)) return;
    const path = pathOf(id);
    // Pushed only when the focused window and the address bar disagree; the
    // title is set either way, since arriving via popstate leaves the path
    // already correct but the title still that of the previous panel.
    if (window.location.pathname !== path) window.history.pushState(null, "", path);
    document.title = titleOf(id);
  }, [focusedId]);

  useEffect(() => {
    const onPop = () => {
      const route = routeOf(window.location.pathname);
      if (route) openRef.current(route.id);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
}

function DesktopInner({
  panels,
  fullscreen,
  toggleFullscreen,
}: {
  panels: Panel[];
  fullscreen: boolean;
  toggleFullscreen: () => void;
}) {
  const { open, focusedId } = useWindows();
  const theme = useSyncExternalStore(subscribeTheme, getTheme, () => "synthwave");

  useUrlSync(focusedId, (id) => {
    const p = panels.find((w) => w.id === id);
    if (p) open({ id: p.id, title: p.title, icon: p.icon });
  });

  const openPanel = (p: Panel) => {
    open({ id: p.id, title: p.title, icon: p.icon });
    // A window that's already open doesn't re-run Window's focus-on-open, so
    // launching it again would leave a keyboard user stranded on the icon,
    // several tab stops short of the content they just asked for.
    // A timeout, not rAF: rAF is paused while the tab is hidden, so a window
    // opened in a backgrounded tab would never receive focus.
    setTimeout(() => {
      document
        .querySelector<HTMLElement>(`[data-window-id="${p.id}"] .rd-window__titlebar`)
        ?.focus();
    }, 0);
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
    fullscreen,
    toggleFullscreen,
    powerOff,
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
    panels.filter((p) => (p.group ?? (p.side === "right" ? "diversions" : "portfolio")) === g);
  const menu: MenuItem[] = [
    { id: "portfolio", label: "Portfolio", icon: "🗂️", children: inGroup("portfolio").map(entry) },
    { id: "programs", label: "Programs", icon: "💾", children: inGroup("programs").map(entry) },
    {
      id: "diversions",
      label: "Diversions",
      icon: "🎮",
      children: inGroup("diversions").map(entry),
    },
    { id: "blog", label: "Blog", icon: "📰", href: "/blog" },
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
      label: "Full screen",
      icon: "🖥️",
      checked: fullscreen,
      onSelect: toggleFullscreen,
    },
    { type: "separator", id: "sep-2" },
    { id: "shutdown", label: "Shut down…", icon: "⏻", onSelect: powerOff },
  ];

  return (
    <DesktopContext value={api}>
      <div className="rd-desktop">
        <div className="rd-desktop__surface" id="screen-content" tabIndex={-1}>
          <IconColumn panels={left} label="Portfolio" onOpen={openPanel}>
            {/* The blog is its own set of pages, not a window. */}
            <li>
              <DesktopIcon icon="📰" label="Blog" href="/blog" />
            </li>
          </IconColumn>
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
                  [p.disableOnTouch && "rd-window--touch-hide", p.bare && "rd-window--bare"]
                    .filter(Boolean)
                    .join(" ") || undefined
                }
              >
                {App ? <App /> : p.node}
              </Window>
            );
          })}
        </div>

        <Taskbar brand="AY//OS" start={<StartMenu items={menu} />} />
      </div>
    </DesktopContext>
  );
}
