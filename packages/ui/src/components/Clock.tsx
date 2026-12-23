"use client";

import { useEffect, useState } from "react";

/** Ticking HH:MM clock; pressing it shows the date instead. Renders a stable
 *  placeholder on the server to avoid a hydration mismatch, then hydrates to
 *  real time. */
export function Clock({ onPress }: { onPress?: () => void }) {
  const [now, setNow] = useState<Date | null>(null);
  const [showDate, setShowDate] = useState(false);

  useEffect(() => {
    const update = () => setNow(new Date());
    update();
    const t = setInterval(update, 15_000);
    return () => clearInterval(t);
  }, []);

  const text = !now
    ? "--:--"
    : showDate
      ? now.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })
      : now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <button
      type="button"
      className="rd-clock"
      title={showDate ? "Show the time" : "Show the date"}
      onClick={() => {
        setShowDate((d) => !d);
        onPress?.();
      }}
    >
      <time suppressHydrationWarning>{text}</time>
    </button>
  );
}
