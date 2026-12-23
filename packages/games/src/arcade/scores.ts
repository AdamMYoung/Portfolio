/** Best scores and the sound switch, kept in this browser only. */
const KEY = "ay-arcade";
export const SCORE_EVENT = "ay:arcade-score";

type Saved = { best: Record<string, number>; sound: boolean };

function read(): Saved {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Saved> | null;
    return { best: { ...v?.best }, sound: v?.sound === true };
  } catch {
    return { best: {}, sound: false };
  }
}
function write(s: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* private mode: scores last as long as the window */
  }
}

export const bestScores = () => read().best;
export const soundOn = () => read().sound;
export const setSound = (sound: boolean) => write({ ...read(), sound });

/** Records a finished run. True if it beat the previous best. */
export function submitScore(id: string, score: number): boolean {
  const s = read();
  const beaten = score > (s.best[id] ?? 0);
  write({ ...s, best: { ...s.best, [id]: Math.max(score, s.best[id] ?? 0) } });
  window.dispatchEvent(new CustomEvent(SCORE_EVENT, { detail: { id, score } }));
  return beaten;
}
