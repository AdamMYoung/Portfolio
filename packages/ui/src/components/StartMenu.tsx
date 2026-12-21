"use client";

import {
  type KeyboardEvent as ReactKeyboardEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { cn } from "../lib/cn";

export type MenuItem =
  | { type: "separator"; id: string }
  | {
      type?: "item";
      id: string;
      label: string;
      /** Glyph/emoji before the label. */
      icon?: string;
      /** Right-aligned note, e.g. a shortcut. */
      hint?: string;
      /** Shows a tick; for toggles and the active theme. */
      checked?: boolean;
      /** A plain link (full navigation). */
      href?: string;
      onSelect?: () => void;
      /** Makes this a submenu. */
      children?: MenuItem[];
      /** Extra class on the row (e.g. to hide it on touch devices). */
      className?: string;
    };

type Props = {
  items: MenuItem[];
  /** Label on the button. */
  label?: string;
  className?: string;
};

const ITEM = ':scope > [role="none"] > [role^="menuitem"]';

/** Start-menu style launcher: one button, a menu that opens above it, nested
 *  submenus. WAI-ARIA menu button pattern: Arrow keys move, Right/Enter open a
 *  submenu, Left/Escape close it, Tab or a click outside dismisses. On narrow
 *  screens submenus unfold in place instead of flying out sideways. */
export function StartMenu({ items, label = "Start", className }: Props) {
  const [open, setOpen] = useState(false);
  /** Ids of the submenus currently unfolded, outermost first. */
  const [path, setPath] = useState<string[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    setPath([]);
    if (refocus) buttonRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    // First item gets focus so the keyboard can carry on straight away.
    rootRef.current?.querySelector<HTMLElement>('[role="menu"] [role^="menuitem"]')?.focus();
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open, close]);

  // Keep an opened submenu on screen. Where submenus unfold in place, the one just opened can land below the
  // fold of the scrolling menu: bring it into view. The menu is scrolled by
  // hand because scrollIntoView would also move the monitor's own scrollers.
  useEffect(() => {
    const menu = path.length ? rootRef.current?.querySelector<HTMLElement>(".rd-menu") : null;
    const sub = [...(menu?.querySelectorAll<HTMLElement>(".rd-menu--sub") ?? [])].at(-1);
    const row = sub?.parentElement;
    if (!menu || !sub || !row) return;
    if (getComputedStyle(sub).position === "absolute") {
      // A flyout: slide it up if it would hang below the menu (and so the screen).
      const over = sub.getBoundingClientRect().bottom - menu.getBoundingClientRect().bottom;
      if (over > 0) sub.style.marginTop = `${-over}px`;
      return;
    }
    if (menu.scrollHeight <= menu.clientHeight) return;
    const below = sub.getBoundingClientRect().bottom - menu.getBoundingClientRect().bottom;
    const above = row.getBoundingClientRect().top - menu.getBoundingClientRect().top;
    // Never so far that the row that was tapped scrolls off the top.
    if (below > 0) menu.scrollTop += Math.min(below + 4, above);
    else if (above < 0) menu.scrollTop += above;
  }, [path]);

  const onKeyDown = (e: ReactKeyboardEvent) => {
    const menu = (e.target as HTMLElement).closest<HTMLElement>('[role="menu"]');
    const current = (e.target as HTMLElement).closest<HTMLElement>('[role^="menuitem"]');
    if (!menu || !current) return;
    const siblings = [...menu.querySelectorAll<HTMLElement>(ITEM)];
    const i = siblings.indexOf(current);
    const go = (el: HTMLElement | undefined) => {
      e.preventDefault();
      el?.focus();
    };
    switch (e.key) {
      case "ArrowDown":
        return go(siblings[(i + 1) % siblings.length]);
      case "ArrowUp":
        return go(siblings[(i - 1 + siblings.length) % siblings.length]);
      case "Home":
        return go(siblings[0]);
      case "End":
        return go(siblings.at(-1));
      case "ArrowRight": {
        if (current.getAttribute("aria-haspopup") !== "menu") return;
        e.preventDefault();
        const id = current.dataset.menuId as string;
        const depth = Number(current.dataset.depth);
        setPath((p) => [...p.slice(0, depth), id]);
        // The submenu mounts on the next render.
        requestAnimationFrame(() =>
          current.parentElement
            ?.querySelector<HTMLElement>('[role="menu"] [role^="menuitem"]')
            ?.focus()
        );
        return;
      }
      case "ArrowLeft": {
        const parentItem = menu.parentElement?.querySelector<HTMLElement>(
          ':scope > [role^="menuitem"]'
        );
        if (!parentItem) return;
        e.preventDefault();
        setPath((p) => p.slice(0, Number(parentItem.dataset.depth)));
        parentItem.focus();
        return;
      }
      case "Escape":
        e.preventDefault();
        e.stopPropagation();
        return close(true);
      case "Tab":
        return close(false);
    }
  };

  const renderMenu = (list: MenuItem[], depth: number, root = false) => (
    <div
      role="menu"
      id={root ? menuId : undefined}
      aria-label={root ? label : undefined}
      className={cn("rd-menu", !root && "rd-menu--sub")}
    >
      {list.map((item) => {
        if (item.type === "separator") {
          return <hr key={item.id} className="rd-menu__sep" />;
        }
        const sub = item.children;
        const expanded = !!sub && path[depth] === item.id;
        const content = (
          <>
            <span className="rd-menu__icon" aria-hidden="true">
              {item.icon ?? ""}
            </span>
            <span className="rd-menu__label">{item.label}</span>
            {item.checked ? <span aria-hidden="true">✓</span> : null}
            {item.hint ? <span className="rd-menu__hint">{item.hint}</span> : null}
            {sub ? (
              <span className="rd-menu__arrow" aria-hidden="true">
                ▸
              </span>
            ) : null}
          </>
        );
        return (
          <div
            key={item.id}
            role="none"
            className={cn("rd-menu__row", item.className)}
            onPointerEnter={(e) => {
              // Hover opens flyouts for a mouse only; touch taps instead.
              if (e.pointerType === "mouse")
                setPath((p) => (sub ? [...p.slice(0, depth), item.id] : p.slice(0, depth)));
            }}
          >
            {item.href && !sub ? (
              <a
                role="menuitem"
                tabIndex={-1}
                href={item.href}
                className="rd-menu__item"
                data-depth={depth}
                data-menu-id={item.id}
              >
                {content}
              </a>
            ) : (
              <button
                type="button"
                {...(item.checked === undefined
                  ? { role: "menuitem" }
                  : { role: "menuitemcheckbox", "aria-checked": item.checked })}
                aria-haspopup={sub ? "menu" : undefined}
                aria-expanded={sub ? expanded : undefined}
                tabIndex={-1}
                className="rd-menu__item"
                data-depth={depth}
                data-menu-id={item.id}
                onClick={() => {
                  if (sub) {
                    setPath((p) =>
                      expanded ? p.slice(0, depth) : [...p.slice(0, depth), item.id]
                    );
                    return;
                  }
                  close(false);
                  item.onSelect?.();
                }}
              >
                {content}
              </button>
            )}
            {sub && expanded ? renderMenu(sub, depth + 1) : null}
          </div>
        );
      })}
    </div>
  );

  return (
    <div ref={rootRef} className={cn("rd-start", className)} onKeyDown={onKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        className={cn("rd-start__btn", open && "rd-start__btn--open")}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => (open ? close(false) : setOpen(true))}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span aria-hidden="true">▚ </span>
        {label}
      </button>
      {open ? renderMenu(items, 0, true) : null}
    </div>
  );
}
