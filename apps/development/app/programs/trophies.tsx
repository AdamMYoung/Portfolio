"use client";

import { setTheme } from "@portfolio/design-tokens";
import { Button } from "@portfolio/ui";
import { useEffect, useState, useSyncExternalStore } from "react";
import { found, NONE, onSecret, SECRETS } from "../secrets";
import { getCounts } from "../shared/client";
import type { Counts } from "../shared/rules";

/** What's been found, and a nudge towards what hasn't. */
export default function Trophies() {
  const ids = useSyncExternalStore(onSecret, found, () => NONE);
  const [counts, setCounts] = useState<Counts>({});
  useEffect(() => {
    let live = true;
    getCounts().then((c) => {
      if (live && c) setCounts(c);
    });
    return () => {
      live = false;
    };
  }, []);
  const all = ids.length === SECRETS.length;
  return (
    <div className="trophies">
      <h2>
        {ids.length} of {SECRETS.length} found
      </h2>
      <ul>
        {SECRETS.map((s) => {
          const got = ids.includes(s.id);
          const others = counts[`secret:${s.id}`] ?? 0;
          return (
            <li key={s.id} className={got ? "trophies__got" : undefined}>
              <span aria-hidden="true">{got ? "🗝️" : "🔒"}</span>
              <span>
                <strong>{got ? s.name : "???"}</strong>
                <br />
                {s.hint}
                {others ? (
                  <small>
                    <br />
                    Found {others === 1 ? "once" : `${others.toLocaleString("en-GB")} times`} so far
                  </small>
                ) : null}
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
