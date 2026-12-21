"use client";

type Props = {
  fullscreen: boolean;
  onToggle: () => void;
  className?: string;
};

/** Stage control: expand the monitor to fill the display, and back. */
export function FullscreenToggle({ fullscreen, onToggle, className }: Props) {
  return (
    <button
      type="button"
      aria-pressed={fullscreen}
      onClick={onToggle}
      className={`crt-motion-toggle${className ? ` ${className}` : ""}`}
    >
      <span className="crt-motion-toggle__label">
        <span aria-hidden="true">{fullscreen ? "⤡ " : "⤢ "}</span>
        {fullscreen ? "Exit full screen" : "Full screen"}
      </span>
    </button>
  );
}
