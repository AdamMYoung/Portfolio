"use client";

import { createContext, type ReactNode, useCallback, useContext, useMemo, useReducer } from "react";

export type WindowMeta = {
  id: string;
  title: string;
  /** Short glyph/emoji shown in the taskbar + titlebar. */
  icon?: string;
  /** Open it filling the desktop. The visitor can restore it as usual. */
  maximized?: boolean;
};

/** `launch` goes up each time the window is opened afresh, or asked to fill the
 *  desktop, so that Window knows to take up `maximized` again. */
export type WindowState = WindowMeta & { minimized: boolean; launch: number };

type State = { stack: WindowState[]; launches: number }; // index order === z-order, last === focused

type Action =
  | { type: "open"; meta: WindowMeta }
  | { type: "close"; id: string }
  | { type: "focus"; id: string }
  | { type: "toggleMin"; id: string };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "open": {
      const was = state.stack.find((w) => w.id === action.meta.id);
      const rest = state.stack.filter((w) => w.id !== action.meta.id);
      const launch = !was || action.meta.maximized ? state.launches + 1 : was.launch;
      return {
        stack: [...rest, { ...action.meta, minimized: false, launch }],
        launches: Math.max(state.launches, launch),
      };
    }
    case "close":
      return { ...state, stack: state.stack.filter((w) => w.id !== action.id) };
    case "focus": {
      const target = state.stack.find((w) => w.id === action.id);
      if (!target) return state;
      const rest = state.stack.filter((w) => w.id !== action.id);
      return { ...state, stack: [...rest, { ...target, minimized: false }] };
    }
    case "toggleMin":
      return {
        ...state,
        stack: state.stack.map((w) => (w.id === action.id ? { ...w, minimized: !w.minimized } : w)),
      };
    default:
      return state;
  }
}

type Ctx = {
  stack: WindowState[];
  open: (meta: WindowMeta) => void;
  close: (id: string) => void;
  focus: (id: string) => void;
  toggleMinimize: (id: string) => void;
  isOpen: (id: string) => boolean;
  zIndexOf: (id: string) => number;
  focusedId: string | null;
};

const WindowContext = createContext<Ctx | null>(null);

export function WindowManagerProvider({
  children,
  initialOpen = [],
}: {
  children: ReactNode;
  /** Windows open on first render — included in the SSR HTML so their content
   *  is present before hydration (SEO + no-JS partial rendering). */
  initialOpen?: WindowMeta[];
}) {
  const [state, dispatch] = useReducer(reducer, {
    stack: initialOpen.map((m) => ({ ...m, minimized: false, launch: 0 })),
    launches: 0,
  });

  const open = useCallback((meta: WindowMeta) => dispatch({ type: "open", meta }), []);
  const close = useCallback((id: string) => dispatch({ type: "close", id }), []);
  const focus = useCallback((id: string) => dispatch({ type: "focus", id }), []);
  const toggleMinimize = useCallback((id: string) => dispatch({ type: "toggleMin", id }), []);

  const value = useMemo<Ctx>(() => {
    const visible = state.stack.filter((w) => !w.minimized);
    const focusedId = visible.at(-1)?.id ?? null;
    return {
      stack: state.stack,
      open,
      close,
      focus,
      toggleMinimize,
      isOpen: (id) => state.stack.some((w) => w.id === id),
      zIndexOf: (id) => state.stack.findIndex((w) => w.id === id),
      focusedId,
    };
  }, [state.stack, open, close, focus, toggleMinimize]);

  return <WindowContext.Provider value={value}>{children}</WindowContext.Provider>;
}

export function useWindows(): Ctx {
  const ctx = useContext(WindowContext);
  if (!ctx) throw new Error("useWindows must be used within <WindowManagerProvider>");
  return ctx;
}
