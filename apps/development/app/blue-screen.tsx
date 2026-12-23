"use client";

import { useEffect, useRef } from "react";

/** The fork bomb's reward. Any key or a click reboots; nothing was harmed. */
export default function BlueScreen({ onReboot }: { onReboot: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      onReboot();
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      before?.focus?.();
    };
  }, [onReboot]);

  return (
    <button ref={ref} type="button" className="bsod" onClick={onReboot}>
      <span className="bsod__title">{"AY//OS"}</span>
      <span>
        A fatal exception 0E has occurred at 0028:C0FFEE42 in VXD FORK(01) + 0000BEEF. The current
        shell has had enough.
      </span>
      <span>
        * Everything is fine. Nothing here was real.
        <br />* You will lose no unsaved work, unless you were in Paint.
      </span>
      <span>Press any key to continue _</span>
    </button>
  );
}
