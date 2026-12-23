/** Which cartridge is in the machine. A tiny store of its own, so a page can
 *  put one in without loading the arcade. */
let slot: string | null = null;
const listeners = new Set<() => void>();

export const currentCart = () => slot;
export function insertCart(id: string | null) {
  slot = id;
  for (const l of listeners) l();
}
export function onCart(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
