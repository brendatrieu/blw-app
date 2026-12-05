// Ledger 1171: where grocery ticks live. On this phone only, in browser
// storage, one entry per baby: the web-only piece, behind this one small
// module (like src/pwa/updateMode.ts). A native shell, or ticks shared
// between parents through the API, swaps this file and nothing else.
import type { Ticks } from "./grocery.js";

const key = (babyId: string) => `blw-grocery-ticks:${babyId}`;

/** The baby's stored ticks; none when storage is blocked or holds junk. */
export function loadTicks(babyId: string): Ticks {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key(babyId)) ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, number] => typeof entry[1] === "number"));
  } catch {
    return {};
  }
}

export function saveTicks(babyId: string, ticks: Ticks): void {
  try {
    if (Object.keys(ticks).length === 0) localStorage.removeItem(key(babyId));
    else localStorage.setItem(key(babyId), JSON.stringify(ticks));
  } catch {
    // Storage blocked or full: ticks just do not outlive the page.
  }
}
