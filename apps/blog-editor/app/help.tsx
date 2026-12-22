"use client";

import { useEffect, useRef } from "react";
import { TOOLS } from "./tools";

export function Help({ cmd, onClose }: { cmd: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  const rows: [string, string][] = [
    ["/", "Add a heading, list, image, figure… (on an empty line)"],
    [`${cmd}S`, "Save"],
    ...TOOLS.filter((t) => t.key).map((t): [string, string] => [`${cmd}${t.key}`, t.name]),
    [`${cmd}\\`, "Switch between Write, Split and Read"],
    [`${cmd}.`, "Details and publishing"],
    ["Tab", "Nest a list item (Shift+Tab to un-nest)"],
    ["* _ `", "Goes round the words you've selected"],
    ["Paste a link", "Over selected words, makes them a link"],
    ["Double-click", "A figure's line opens it"],
    [`${cmd}/`, "This list"],
  ];
  return (
    <dialog
      ref={ref}
      className="ed-help"
      aria-labelledby="help-title"
      onClose={onClose}
      onPointerDown={(e) => e.target === ref.current && ref.current.close()}
    >
      <h2 id="help-title">Shortcuts</h2>
      <dl>
        {rows.map(([k, what]) => (
          <div key={k}>
            <dt>
              <kbd>{k}</kbd>
            </dt>
            <dd>{what}</dd>
          </div>
        ))}
      </dl>
      <button type="button" className="ed__btn ed__btn--big" onClick={() => ref.current?.close()}>
        Close
      </button>
    </dialog>
  );
}
