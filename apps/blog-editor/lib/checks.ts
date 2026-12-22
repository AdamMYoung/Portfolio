import { figuresIn } from "./figure-ops.ts";
import { headingsOf } from "./highlight.ts";

/** What to look over before publishing. None of it stops anyone. */
export type Check = {
  id: string;
  ok: boolean;
  label: string;
  /** What to do about it. */
  hint?: string;
  /** Where to go: a place in the source, or a field in Details. */
  at?: number;
  field?: "title" | "description" | "tags";
};

export const DESCRIPTION = { min: 50, max: 160 };

export function checks(p: {
  title: string;
  description: string;
  tags: string[];
  body: string;
}): Check[] {
  // Blanked, not removed, so that places in the text stay right.
  const prose = p.body.replace(/^(```|~~~)[\s\S]*?^\1[^\n]*$|`[^`\n]*`/gm, (m) =>
    m.replace(/[^\n]/g, " ")
  );
  const n = p.description.trim().length;
  const bare = /!\[\s*\]\([^)]*\)/.exec(prose);
  const empty = /\[[^\]]*\]\(\s*(?:https?:\/\/)?\s*\)/.exec(prose);
  const broken = figuresIn(p.body).find((f) => !f.figure);
  const heads = headingsOf(p.body);
  const jump = heads.find((h, i) => h.level > (heads[i - 1]?.level ?? 1) + 1);
  return [
    { id: "title", ok: !!p.title.trim(), label: "Has a title", field: "title" },
    {
      id: "body",
      ok: /[\p{L}\p{N}]/u.test(prose),
      label: "Has something to read",
      at: 0,
    },
    {
      id: "description",
      ok: n >= DESCRIPTION.min && n <= DESCRIPTION.max,
      label: "Description fits search results",
      hint: !n
        ? "Add a sentence or two saying what it's about."
        : n < DESCRIPTION.min
          ? `A little short: ${n} of at least ${DESCRIPTION.min} characters.`
          : `Will be cut off: ${n} of ${DESCRIPTION.max} characters.`,
      field: "description",
    },
    { id: "tags", ok: p.tags.length > 0, label: "Has a tag", field: "tags" },
    {
      id: "alt",
      ok: !bare,
      label: "Images are described",
      hint: "One has nothing in its [ ], so a screen reader can't say what it shows.",
      at: bare?.index,
    },
    {
      id: "links",
      ok: !empty,
      label: "Links go somewhere",
      hint: "One has no address yet.",
      at: empty?.index,
    },
    {
      id: "headings",
      ok: !jump,
      label: "Headings step down in order",
      hint: jump ? `“${jump.text}” skips a level.` : undefined,
      at: jump?.at,
    },
    {
      id: "figures",
      ok: !broken,
      label: "Figures can be drawn",
      hint: "One has data that isn't valid.",
      at: broken?.start,
    },
  ];
}
