"use client";

import { setTheme } from "@portfolio/design-tokens";
import { Button } from "@portfolio/ui";
import { useSyncExternalStore } from "react";
import { found, NONE, onSecret, SECRETS } from "../secrets";

/** What's been found, and a nudge towards what hasn't. */
export default function Trophies() {
  const ids = useSyncExternalStore(onSecret, found, () => NONE);
  const all = ids.length === SECRETS.length;
  return (
    <div className="trophies">
      <h2>
        {ids.length} of {SECRETS.length} found
      </h2>
      <ul>
        {SECRETS.map((s) => {
          const got = ids.includes(s.id);
          return (
            <li key={s.id} className={got ? "trophies__got" : undefined}>
              <span aria-hidden="true">{got ? "🗝️" : "🔒"}</span>
              <span>
                <strong>{got ? s.name : "???"}</strong>
                <br />
                {s.hint}
              </span>
            </li>
          );
        })}
      </ul>
      {all ? (
        <p>
          That's all of them. Really. Your reward is a colour scheme:{" "}
          <Button onClick={() => setTheme("vapor")}>Vaporwave</Button>
        </p>
      ) : null}
    </div>
  );
}
