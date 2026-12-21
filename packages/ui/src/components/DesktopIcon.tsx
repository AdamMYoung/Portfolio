"use client";

import { cn } from "../lib/cn";

type Props = {
  icon: string;
  label: string;
  onOpen?: () => void;
  /** Makes it a real link (full navigation) instead of a window launcher. */
  href?: string;
  className?: string;
};

/** A labelled launcher on the desktop: a button that opens a window, or a link
 *  when given `href`. */
export function DesktopIcon({ icon, label, onOpen, href, className }: Props) {
  const content = (
    <>
      <span className="rd-icon__glyph" aria-hidden="true">
        {icon}
      </span>
      <span className="rd-icon__label">{label}</span>
    </>
  );

  if (href) {
    return (
      <a className={cn("rd-icon", className)} href={href} onClick={onOpen}>
        {content}
      </a>
    );
  }

  return (
    <button
      type="button"
      className={cn("rd-icon", className)}
      onClick={onOpen}
      onDoubleClick={onOpen}
    >
      {content}
    </button>
  );
}
