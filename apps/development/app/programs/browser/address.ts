/** Where the browser should go next, set from outside it (a project card, a
 *  shortcut). Its own tiny store, so using it doesn't load the browser. */
let pending: string | null = null;
const listeners = new Set<() => void>();

export function browseTo(url: string) {
  pending = url;
  for (const l of listeners) l();
}
export function takeAddress(): string | null {
  const url = pending;
  pending = null;
  return url;
}
export function onAddress(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
