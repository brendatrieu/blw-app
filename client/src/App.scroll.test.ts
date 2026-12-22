// Ledger 851: OutsideAppLayout (sign-in, sign-up, About, the password pages)
// starts each screen at the top, as AppLayout does. Without it, Sign out from
// a scrolled Settings opened a taller-than-the-window /login at its bottom,
// the 👋 above the screen.
// Ledger 1181 (and 1162): Back/forward lands where that page was left, put
// back by the app, not the browser. iOS WebKit's own restore runs at popstate,
// while the page being left is on screen; from a page too short to scroll it
// cannot move and goes on drawing for the offset it aimed at (sticky header
// and filter strip blank until the next scroll).
// Node env: drive both layouts and the hook as plain functions with their
// layout effects captured through a vi.hoisted store, committed by hand the
// way React does (changed deps: cleanup, then effect), against a fake window.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  const store = {
    layout: [] as { fn: () => unknown; deps: unknown[] }[],
    pathname: "/login",
    key: "default",
    navType: "PUSH" as "PUSH" | "POP" | "REPLACE",
  };
  return {
    store,
    useState: (init: unknown) => [init, () => {}],
    useRef: (init: unknown) => ({ current: init }),
    useEffect: () => {},
    useLayoutEffect: (fn: () => unknown, deps: unknown[]) => store.layout.push({ fn, deps }),
  };
});

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, useState: h.useState, useRef: h.useRef, useEffect: h.useEffect, useLayoutEffect: h.useLayoutEffect };
});
vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    useLocation: () => ({ pathname: h.store.pathname, search: "", hash: "", key: h.store.key }),
    useNavigationType: () => h.store.navType,
  };
});

import { OutsideAppLayout } from "./App.js";
import { AppLayout, RESTORE_MAX_FRAMES, useScrollToTopOnPathChange } from "./components/AppLayout.js";
import { clearEntryState } from "./lib/entryState.js";

type NavType = "PUSH" | "POP" | "REPLACE";

// What React committed per layout effect slot: its deps and its cleanup.
let committed: { deps: unknown[]; cleanup: unknown }[] = [];
/** One route change, committed React's way: changed slots' cleanups, then their effects. */
function navigate(layout: () => unknown, pathname: string, key: string, navType: NavType) {
  Object.assign(h.store, { pathname, key, navType, layout: [] });
  layout();
  expect(h.store.layout.some((e) => e.deps.length === 1 && e.deps[0] === pathname), "a layout effect keyed on the pathname alone").toBe(true);
  const changed = h.store.layout.map(({ deps }, i) => !committed[i] || deps.some((dep, j) => !Object.is(dep, committed[i]!.deps[j])));
  changed.forEach((yes, i) => yes && typeof committed[i]?.cleanup === "function" && (committed[i]!.cleanup as () => void)());
  h.store.layout.forEach(({ fn, deps }, i) => {
    if (changed[i]) committed[i] = { deps, cleanup: fn() };
  });
}
/** Unmounting the layout (cook mode sits outside both). */
function leaveLayout() {
  committed.forEach(({ cleanup }) => typeof cleanup === "function" && (cleanup as () => void)());
  committed = [];
}

let listeners: Set<() => void>;
let frames: Map<number, () => void>;
let doc: { documentElement: { scrollHeight: number } };
let win: {
  scrollX: number;
  scrollY: number;
  innerHeight: number;
  history: { scrollRestoration: string };
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
  scrollTo: ReturnType<typeof vi.fn<(x: number, y: number) => void>>;
};
/** The page moving (a finger, a script, or the clamp a shorter page causes). */
function scroll(y: number) {
  win.scrollY = y;
  listeners.forEach((listener) => listener());
}
function frame(n = 1) {
  for (let i = 0; i < n; i++) {
    const due = [...frames.values()];
    frames.clear();
    due.forEach((callback) => callback());
  }
}

beforeEach(() => {
  listeners = new Set();
  frames = new Map();
  let nextFrame = 1;
  doc = { documentElement: { scrollHeight: 3000 } };
  win = {
    scrollX: 0,
    scrollY: 0,
    innerHeight: 800,
    history: { scrollRestoration: "auto" },
    addEventListener: (type, listener) => void (type === "scroll" && listeners.add(listener)),
    removeEventListener: (_type, listener) => void listeners.delete(listener),
    scrollTo: vi.fn((_x: number, y: number) => scroll(Math.max(0, Math.min(y, doc.documentElement.scrollHeight - win.innerHeight)))),
  };
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", doc);
  vi.stubGlobal("requestAnimationFrame", (callback: () => void) => {
    frames.set(nextFrame, callback);
    return nextFrame++;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
});
afterEach(() => {
  leaveLayout();
  vi.unstubAllGlobals();
});

describe.each([
  ["OutsideAppLayout", OutsideAppLayout],
  ["AppLayout", AppLayout],
])("%s scroll on a route change (ledgers 851, 1181)", (name, layout) => {
  it("starts a forward or replaced navigation at the top", () => {
    navigate(layout, "/login", `${name}-top-1`, "REPLACE"); // Sign out → /login
    scroll(300);
    navigate(layout, "/about", `${name}-top-2`, "PUSH"); // More → About
    expect(win.scrollTo.mock.calls).toEqual([
      [0, 0],
      [0, 0],
    ]);
  });

  it("turns the browser's own restore off and lands Back/Forward (POP) where that page was left", () => {
    navigate(layout, "/about", `${name}-pop-1`, "PUSH");
    expect(win.history.scrollRestoration).toBe("manual");
    scroll(500);
    navigate(layout, "/login", `${name}-pop-2`, "PUSH");
    win.scrollTo.mockClear();
    navigate(layout, "/about", `${name}-pop-1`, "POP");
    expect(win.scrollTo.mock.calls).toEqual([[0, 500]]);
  });
});

describe("useScrollToTopOnPathChange: the app restores Back's scroll (ledger 1181)", () => {
  const hook = useScrollToTopOnPathChange;

  it("Back from a page too short to scroll lands where the list was left, in the same commit", () => {
    navigate(hook, "/storage", "short-list", "PUSH");
    scroll(600);
    // A storage item, one window tall: the page clamps to 0 (saved as the item's, not the list's).
    doc.documentElement.scrollHeight = 800;
    navigate(hook, "/storage/1", "short-item", "PUSH");
    scroll(0);
    doc.documentElement.scrollHeight = 3000;
    win.scrollTo.mockClear();
    navigate(hook, "/storage", "short-list", "POP");
    expect(win.scrollTo.mock.calls).toEqual([[0, 600]]);
    expect(win.scrollY).toBe(600);
  });

  it("leaving the layout (cook mode) stops saving, so cook's X lands back on the recipe's place", () => {
    navigate(hook, "/recipes/r1", "cook-recipe", "PUSH");
    scroll(445);
    leaveLayout();
    expect(listeners.size).toBe(0);
    scroll(0); // cook mode is one screen
    navigate(hook, "/recipes/r1", "cook-recipe", "POP");
    expect(win.scrollTo).toHaveBeenLastCalledWith(0, 445);
  });

  it("a Back waits for its page to grow tall enough, then lands once", () => {
    navigate(hook, "/recipes", "wait-list", "PUSH");
    scroll(1500);
    navigate(hook, "/recipes/r2", "wait-item", "PUSH");
    doc.documentElement.scrollHeight = 900; // the list still loading
    win.scrollTo.mockClear();
    navigate(hook, "/recipes", "wait-list", "POP");
    frame(5);
    expect(win.scrollTo).not.toHaveBeenCalled();
    doc.documentElement.scrollHeight = 3000;
    frame();
    expect(win.scrollTo.mock.calls).toEqual([[0, 1500]]);
    frame(RESTORE_MAX_FRAMES);
    expect(win.scrollTo).toHaveBeenCalledTimes(1);
  });

  it(`gives up after ${RESTORE_MAX_FRAMES} frames and lands as far as the page goes, never above the top`, () => {
    navigate(hook, "/foods", "give-list", "PUSH");
    scroll(1500);
    navigate(hook, "/foods/apple", "give-item", "PUSH");
    doc.documentElement.scrollHeight = 1600; // 800 to scroll
    win.scrollTo.mockClear();
    navigate(hook, "/foods", "give-list", "POP");
    frame(RESTORE_MAX_FRAMES - 1);
    expect(win.scrollTo).not.toHaveBeenCalled();
    frame();
    expect(win.scrollTo.mock.calls).toEqual([[0, 800]]);

    navigate(hook, "/foods/apple", "give-item", "POP");
    scroll(400);
    navigate(hook, "/more", "give-more", "PUSH");
    doc.documentElement.scrollHeight = 500; // shorter than the window
    win.scrollTo.mockClear();
    navigate(hook, "/foods/apple", "give-item", "POP");
    frame(RESTORE_MAX_FRAMES);
    expect(win.scrollTo.mock.calls).toEqual([[0, 0]]);
  });

  it("a Back to an entry never seen (after a relaunch) lands at the top, not where the page before was", () => {
    navigate(hook, "/foods", "unseen-before", "PUSH");
    scroll(500);
    win.scrollTo.mockClear();
    navigate(hook, "/", "unseen", "POP");
    expect(win.scrollTo.mock.calls).toEqual([[0, 0]]);
  });

  it("a new entry on the same path (the Plan's ?date= replace), never scrolled, is where Back lands (1181e)", () => {
    navigate(hook, "/plan", "plan-today", "PUSH");
    scroll(400);
    navigate(hook, "/plan", "plan-tomorrow", "REPLACE"); // a day tapped, the strip not docked: no scroll
    navigate(hook, "/plan/2026-12-18/s1", "plan-meal", "PUSH");
    win.scrollTo.mockClear();
    navigate(hook, "/plan", "plan-tomorrow", "POP");
    expect(win.scrollTo.mock.calls).toEqual([[0, 400]]);
  });

  it("a new path's entry starts at the top, never at the offset of the page before (1181e)", () => {
    navigate(hook, "/recipes", "seed-list", "PUSH");
    scroll(1500);
    // The browser delivers scroll events a frame later: none arrives before the next route change here.
    win.scrollTo.mockImplementation((_x, y) => void (win.scrollY = Math.max(0, Math.min(y, doc.documentElement.scrollHeight - win.innerHeight))));
    navigate(hook, "/recipes/r4", "seed-item", "PUSH");
    navigate(hook, "/more", "seed-more", "PUSH");
    win.scrollTo.mockClear();
    navigate(hook, "/recipes/r4", "seed-item", "POP");
    expect(win.scrollTo.mock.calls).toEqual([[0, 0]]);
  });

  it("the next route change cancels a Back still waiting", () => {
    navigate(hook, "/recipes", "cancel-list", "PUSH");
    scroll(1500);
    navigate(hook, "/recipes/r3", "cancel-item", "PUSH");
    doc.documentElement.scrollHeight = 900;
    navigate(hook, "/recipes", "cancel-list", "POP");
    navigate(hook, "/", "cancel-home", "PUSH");
    doc.documentElement.scrollHeight = 3000;
    frame(RESTORE_MAX_FRAMES + 1);
    expect(win.scrollTo).not.toHaveBeenCalledWith(0, 1500);
    expect(win.scrollTo).toHaveBeenLastCalledWith(0, 0);
  });

  it("a Back left before it lands keeps that entry's place for the next Forward (1181e: a saved entry is never re-seeded)", () => {
    navigate(hook, "/", "reseed-home", "PUSH");
    navigate(hook, "/recipes", "reseed-list", "PUSH");
    scroll(1500);
    navigate(hook, "/recipes/r5", "reseed-item", "PUSH");
    doc.documentElement.scrollHeight = 900; // the list still loading
    navigate(hook, "/recipes", "reseed-list", "POP"); // waiting at 0: the list's 1500 must stay saved
    navigate(hook, "/", "reseed-home", "POP"); // Back again before it lands
    doc.documentElement.scrollHeight = 3000;
    win.scrollTo.mockClear();
    navigate(hook, "/recipes", "reseed-list", "POP"); // Forward, the list loaded
    expect(win.scrollTo.mock.calls).toEqual([[0, 1500]]);
  });

  it("a new entry on the same path (a search change) keeps the scroll", () => {
    navigate(hook, "/foods", "same-1", "PUSH");
    scroll(700);
    win.scrollTo.mockClear();
    navigate(hook, "/foods", "same-2", "PUSH");
    expect(win.scrollTo).not.toHaveBeenCalled();
    expect(win.scrollY).toBe(700);
  });

  it("after a sign-out Back lands at the top: the filters are gone, so the offset is too (ledger 1188)", () => {
    navigate(hook, "/foods", "out-list", "PUSH");
    scroll(600);
    navigate(hook, "/settings", "out-settings", "PUSH");
    clearEntryState();
    win.scrollTo.mockClear();
    navigate(hook, "/foods", "out-list", "POP");
    expect(win.scrollTo.mock.calls).toEqual([[0, 0]]);
  });
});
