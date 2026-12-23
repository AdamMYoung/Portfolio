"use client";

import type { ReactNode } from "react";
import { cn } from "../lib/cn";
import { Clock } from "./Clock";
import { useWindows } from "./WindowManager";

type Props = {
  /** Left-hand slot, before the brand — the start menu. */
  start?: ReactNode;
  /** Right-hand tray slot — e.g. the motion toggle. */
  tray?: ReactNode;
  brand?: string;
  /** Each press of the clock (which also swaps the time for the date). */
  onClock?: () => void;
};

export function Taskbar({ start, tray, brand = "AY//OS", onClock }: Props) {
  const { stack, focusedId, focus, toggleMinimize } = useWindows();

  return (
    <nav className="rd-taskbar" aria-label="Open windows">
      {start}
      <span className="rd-taskbar__brand">{brand}</span>
      <ul className="rd-taskbar__list">
        {stack.map((w) => {
          const active = focusedId === w.id && !w.minimized;
          return (
            <li key={w.id}>
              <button
                type="button"
                className={cn("rd-taskbar__item", active && "rd-taskbar__item--active")}
                aria-pressed={active}
                onClick={() => (active ? toggleMinimize(w.id) : focus(w.id))}
              >
                {w.icon ? <span aria-hidden="true">{w.icon} </span> : null}
                {w.title}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="rd-taskbar__tray">
        {tray}
        <Clock onPress={onClock} />
      </div>
    </nav>
  );
}
