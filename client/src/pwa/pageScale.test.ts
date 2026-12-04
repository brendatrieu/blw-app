import { afterEach, describe, expect, it, vi } from "vitest";
import { nudgePageScale } from "./pageScale.js";

// Ledger 1162 (unproven candidate): one frame of page scale 1.001 after
// leaving cook mode, then the page's own viewport again. Node env: the meta,
// navigator and frame clock are stand-ins; each frame is run by hand.
const OWN = "width=device-width, initial-scale=1, viewport-fit=cover";
let frames: Array<() => void>;
let meta: { content: string };

function stage(nav: object, withMeta = true) {
  frames = [];
  meta = { content: OWN };
  vi.stubGlobal("navigator", nav);
  vi.stubGlobal("document", {
    querySelector: (selector: string) =>
      withMeta && selector === 'meta[name="viewport"]' ? meta : null,
  });
  vi.stubGlobal("requestAnimationFrame", (callback: () => void) => frames.push(callback));
}

/** Runs the frame callbacks queued so far; ones they queue wait for the next. */
function nextFrame() {
  const due = frames;
  frames = [];
  due.forEach((callback) => callback());
}

afterEach(() => vi.unstubAllGlobals());

describe("nudgePageScale (ledger 1162)", () => {
  it.each([
    ["the installed iOS app", { standalone: true }],
    ["an iOS Safari tab", { standalone: false }],
  ])("in %s: two frames on, one frame at 1.001, then the page's own viewport", (_label, nav) => {
    stage(nav);
    nudgePageScale();
    expect(meta.content).toBe(OWN);
    nextFrame();
    expect(meta.content).toBe(OWN);
    nextFrame();
    expect(meta.content).toBe(`${OWN}, initial-scale=1.001`);
    nextFrame();
    expect(meta.content).toBe(OWN);
    expect(frames).toEqual([]);
  });

  it("leaves desktop and Android alone (no navigator.standalone)", () => {
    stage({});
    nudgePageScale();
    expect(frames).toEqual([]);
    expect(meta.content).toBe(OWN);
  });

  it("does nothing without a viewport meta, or without a document", () => {
    stage({ standalone: true }, false);
    expect(() => nudgePageScale()).not.toThrow();
    expect(frames).toEqual([]);
    vi.stubGlobal("document", undefined);
    expect(() => nudgePageScale()).not.toThrow();
  });
});
