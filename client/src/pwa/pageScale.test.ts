import { afterEach, describe, expect, it, vi } from "vitest";
import { MAX_DRIFT_PX, NUDGE_SCALE, nudgePageScale } from "./pageScale.js";

// Ledger 1162 (unproven candidate): one frame at page scale 1.02 after leaving
// cook mode (a scale iOS applies to the screen, as a small pinch), then the
// page's own viewport; at the top, the 1 px the zoom leaves is put back before
// the header sees it, by a scroll to -1 (one to 0 moves the page, not the
// screen). Node env: the meta, window, navigator and frame clock are
// stand-ins; each frame is run by hand.
const OWN = "width=device-width, initial-scale=1, viewport-fit=cover";
type Listener = { type: string; fn: () => void; options: unknown };
let frames: Array<() => void>;
let meta: { content: string };
let win: {
  scrollX: number;
  scrollY: number;
  scrollTo: ReturnType<typeof vi.fn>;
  listeners: Listener[];
  removed: Listener[];
  addEventListener: (type: string, fn: () => void, options: unknown) => void;
  removeEventListener: (type: string, fn: () => void, options: unknown) => void;
};

function stage(nav: object, { withMeta = true, scrollY = 0 } = {}) {
  frames = [];
  meta = { content: OWN };
  win = {
    scrollX: 0,
    scrollY,
    scrollTo: vi.fn(),
    listeners: [],
    removed: [],
    addEventListener: (type, fn, options) => win.listeners.push({ type, fn, options }),
    removeEventListener: (type, fn, options) => {
      win.removed.push({ type, fn, options });
      win.listeners = win.listeners.filter((listener) => listener.fn !== fn);
    },
  };
  vi.stubGlobal("navigator", nav);
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", {
    querySelector: (selector: string) => (withMeta && selector === 'meta[name="viewport"]' ? meta : null),
  });
  vi.stubGlobal("requestAnimationFrame", (callback: () => void) => frames.push(callback));
}

/** The page lands at `y`: each scroll listener still attached hears it. */
function land(y: number) {
  win.scrollY = y;
  [...win.listeners].filter((listener) => listener.type === "scroll").forEach((listener) => listener.fn());
}

/** Runs the frame callbacks queued so far; ones they queue wait for the next. */
function nextFrame() {
  const due = frames;
  frames = [];
  due.forEach((callback) => callback());
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("nudgePageScale (ledger 1162)", () => {
  it("zooms past WebKit's 0.01 threshold, below which the screen ignores a script scale change", () => {
    expect(NUDGE_SCALE - 1).toBeGreaterThan(0.01);
    expect(NUDGE_SCALE).toBeLessThanOrEqual(1.02);
  });

  it.each([
    ["the installed iOS app", { standalone: true }],
    ["an iOS Safari tab", { standalone: false }],
  ])("in %s: two frames on, one frame at 1.02, then the page's own viewport", (_label, nav) => {
    stage(nav);
    nudgePageScale();
    expect(meta.content).toBe(OWN);
    nextFrame();
    expect(meta.content).toBe(OWN);
    nextFrame();
    expect(meta.content).toBe(`${OWN}, initial-scale=1.02`);
    nextFrame();
    expect(meta.content).toBe(OWN);
    expect(frames).toEqual([]);
  });

  /** Nudges at the top and returns the put-back listener the zoom arms. */
  function armedAtTop() {
    vi.useFakeTimers();
    stage({ standalone: true });
    nudgePageScale();
    nextFrame();
    expect(win.listeners).toEqual([]);
    nextFrame();
    expect(win.listeners).toHaveLength(1);
    return win.listeners[0]!;
  }

  it("at the top: a capture listener (before the header's) puts the zoom's 1 px drift back by a scroll to -1", () => {
    const { type, fn, options } = armedAtTop();
    expect(type).toBe("scroll");
    expect(options).toMatchObject({ capture: true, passive: true });
    land(1);
    // -1, not 0: WebKit moves only the page for a script scroll to 0 there; the screen clamps -1 to the top.
    expect(win.scrollTo).toHaveBeenCalledExactlyOnceWith(0, -1);
    expect(win.removed).toEqual([{ type: "scroll", fn, options: { capture: true } }]);
  });

  it.each([1, 2, 3])("puts back a drift of %i px (the bound is 3)", (y) => {
    armedAtTop();
    expect(MAX_DRIFT_PX).toBe(3);
    land(y);
    expect(win.scrollTo).toHaveBeenCalledExactlyOnceWith(0, -1);
  });

  it.each([4, 30, 39, 40])("leaves %i px alone (a real scroll) and stops listening", (y) => {
    const { fn } = armedAtTop();
    land(y);
    expect(win.scrollTo).not.toHaveBeenCalled();
    expect(win.removed).toEqual([{ type: "scroll", fn, options: { capture: true } }]);
  });

  it("still at the top, or rubber-banding above it: keeps listening, puts nothing back", () => {
    armedAtTop();
    land(0);
    land(-6);
    expect(win.scrollTo).not.toHaveBeenCalled();
    expect(win.removed).toEqual([]);
  });

  it("acts on the first move off the top only, so a later scroll of the user's is never touched", () => {
    armedAtTop();
    land(1);
    land(2);
    land(40);
    land(1);
    expect(win.scrollTo).toHaveBeenCalledTimes(1);
  });

  it("stops listening after 500 ms with no drift", () => {
    const { fn } = armedAtTop();
    vi.advanceTimersByTime(499);
    expect(win.removed).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(win.removed).toEqual([{ type: "scroll", fn, options: { capture: true } }]);
  });

  it("scrolled down: no listener (the zoom returns there by itself, and the header is frosted anyway)", () => {
    stage({ standalone: true }, { scrollY: 400 });
    nudgePageScale();
    nextFrame();
    nextFrame();
    expect(meta.content).toBe(`${OWN}, initial-scale=1.02`);
    expect(win.listeners).toEqual([]);
  });

  it("leaves desktop and Android alone (no navigator.standalone)", () => {
    stage({});
    nudgePageScale();
    expect(frames).toEqual([]);
    expect(meta.content).toBe(OWN);
  });

  it("does nothing without a viewport meta, or without a document", () => {
    stage({ standalone: true }, { withMeta: false });
    expect(() => nudgePageScale()).not.toThrow();
    expect(frames).toEqual([]);
    vi.stubGlobal("document", undefined);
    expect(() => nudgePageScale()).not.toThrow();
  });

  it.each(["requestAnimationFrame", "navigator", "window"])("does nothing without %s", (name) => {
    stage({ standalone: true });
    vi.stubGlobal(name, undefined);
    expect(() => nudgePageScale()).not.toThrow();
    expect(frames).toEqual([]);
    expect(meta.content).toBe(OWN);
  });
});
