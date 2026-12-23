"use client";

import { useSyncExternalStore } from "react";
import { SHORTCUTS } from "../shortcuts";

const never = () => () => {};
const isMac = () => /Mac|iPhone|iPad/.test(navigator.userAgent);

export default function Shortcuts() {
  const alt = useSyncExternalStore(never, isMac, () => false) ? "⌥" : "Alt";
  return (
    <div className="keys">
      {SHORTCUTS.map((g) => (
        <section key={g.group}>
          <h2>{g.group}</h2>
          <dl>
            {g.keys.map((k) => (
              <div key={k.key}>
                <dt>
                  <kbd>{alt}</kbd> <kbd>{k.key}</kbd>
                </dt>
                <dd>{k.does}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <p>
        On a title bar, arrow keys move the window and Shift with an arrow snaps it. A live site in
        the web browser keeps the keys to itself while you're using it.
      </p>
    </div>
  );
}
