import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { useLocation } from "react-router-dom";

/** Ledger 1181: where each history entry was left (AppLayout saves and restores it). Same key and lifetime as below. */
export const savedScroll = new Map<string, number>();
/** Ledger 1188: what a list looked like (filters, search) per history entry (React Router's location key). In memory: after a relaunch, Back opens it clean. */
const entryState = new Map<string, unknown>();

/**
 * `useState` for what decides which items a list shows. Back/forward to an
 * entry starts from what the parent last had there, not from `initial`, so
 * the offset AppLayout puts back (ledger 1181) lands on the same item. A tab
 * tap or a link is a new entry and starts from `initial`. Another entry on
 * the same path keeps the page as it is, as it keeps its scroll.
 */
export function useEntryState<T>(name: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const { key } = useLocation();
  const slot = `${key} ${name}`;
  // `has`, not `??`: a filter the parent cleared is stored as undefined.
  const [value, setValue] = useState<T>(() => (entryState.has(slot) ? (entryState.get(slot) as T) : initial));
  useEffect(() => {
    entryState.set(slot, value);
  }, [slot, value]);
  return [value, setValue];
}

/** Sign-out and account delete: the next account never sees this one's search
 * text. The offsets go too, or Back would land part-way down a clean list. */
export function clearEntryState(): void {
  savedScroll.clear();
  entryState.clear();
}
