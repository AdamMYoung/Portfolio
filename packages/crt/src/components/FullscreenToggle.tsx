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
      <span className="crt-motion-toggle__glyph" aria-hidden="true">
        {fullscreen ? "⤡" : "⤢"}
      </span>
      {/* `__more` is visually hidden on phones, never removed: the accessible
          name stays the full phrase. */}
      <span className="crt-motion-toggle__label">
        {fullscreen ? "Exit" : "Full"}
        <span className="crt-motion-toggle__more">{fullscreen ? " full screen" : " screen"}</span>
      </span>
    </button>
  );
}
