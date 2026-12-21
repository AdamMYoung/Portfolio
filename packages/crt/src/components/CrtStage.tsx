"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { useGyroTilt } from "../hooks/useGyroTilt";
import { useMotionPreference } from "../hooks/useMotionPreference";
import { useParallaxPan } from "../hooks/useParallaxPan";
import { GyroToggle } from "./GyroToggle";
import { SynthwaveBackground } from "./SynthwaveBackground";

type Props = {
  children: ReactNode;
  /** Extra controls rendered in the top-right corner (e.g. <MotionToggle/>). */
  controls?: ReactNode;
  /** Expand the monitor to fill the viewport (see `useFullscreen`). */
  fullscreen?: boolean;
};

/** Full-viewport scene: synthwave backdrop + a pointer-reactive 3D space that
 *  the CRT monitor (passed as `children`) tilts within. */
export function CrtStage({ children, controls, fullscreen = false }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const { reduced } = useMotionPreference();
  const { active: gyroActive } = useGyroTilt();

  useParallaxPan(stageRef, { disabled: reduced || fullscreen, gyroActive });

  // `data-fs-anim` is on only while the expand/collapse plays, so the monitor
  // never carries a transition while the pointer is panning it. It is set
  // during render (not in an effect) so it is already on in the very frame the
  // size changes; otherwise that frame would snap.
  const [seen, setSeen] = useState(fullscreen);
  const [animating, setAnimating] = useState(false);
  if (seen !== fullscreen) {
    setSeen(fullscreen);
    setAnimating(true);
  }
  // biome-ignore lint/correctness/useExhaustiveDependencies: restart the timer on each toggle
  useEffect(() => {
    if (!animating) return;
    const t = setTimeout(() => setAnimating(false), 800);
    return () => clearTimeout(t);
  }, [animating, fullscreen]);

  return (
    <div
      ref={stageRef}
      className="crt-stage"
      data-fs={fullscreen ? "on" : "off"}
      data-fs-anim={animating ? "" : undefined}
    >
      <SynthwaveBackground />
      <div className="crt-stage__controls">
        {controls}
        <GyroToggle />
      </div>
      {children}
    </div>
  );
}
