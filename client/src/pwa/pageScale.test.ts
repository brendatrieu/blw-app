import { afterEach, describe, expect, it, vi } from "vitest";
import { NUDGE_SCALE, nudgePageScale } from "./pageScale.js";

// Ledger 1162 (unproven candidate): one frame at page scale 1.02 after leaving
// cook mode (a scale iOS applies to the screen, as a small pinch), then the
// page's own viewport; at the top, the 1 px the zoom leaves is put back before
// the header sees it. Node env: the meta, window, navigator and frame clock
// are stand-ins; each frame is run by hand.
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
    removeEventListener: (type, fn, options) => win.removed.push({ type, fn, options }),
  };
  vi.stubGlobal("navigator", nav);
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", {
    querySelector: (selector: string) => (withMeta && selector === 'meta[name="viewport"]' ? meta : null),
  });
  vi.stubGlobal("requestAnimationFrame", (callback: () => void) => frames.push(callback));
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

  it("at the top: puts back the zoom's 1 px drift from a capture listener (before the header's), for 500 ms", () => {
    vi.useFakeTimers();
    stage({ standalone: true });
    nudgePageScale();
    nextFrame();
    expect(win.listeners).toEqual([]);
    nextFrame();
    expect(win.listeners).toHaveLength(1);
    const { type, fn, options } = win.listeners[0]!;
    expect(type).toBe("scroll");
    expect(options).toMatchObject({ capture: true, passive: true });
    // The zoom-out lands 1 px down: back to the top.
    win.scrollY = 1;
    fn();
    expect(win.scrollTo).toHaveBeenCalledExactlyOnceWith(0, 0);
    // At the top, or a real scroll (more than the drift): left alone.
    win.scrollY = 0;
    fn();
    win.scrollY = 40;
    fn();
    expect(win.scrollTo).toHaveBeenCalledTimes(1);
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
