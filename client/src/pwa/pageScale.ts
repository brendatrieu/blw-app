/**
 * Ledger 1162: in the iOS 26 installed app the app header was not drawn after
 * leaving cook mode by its X (its box in place, nothing painted in it) until a
 * pinch brought it back. Reproduced on iOS 16.4 in a full-screen web view laid
 * out like the installed app (V-1162 c3): it happens when WebKit's
 * back-navigation scroll restore from the one-screen cook route lands at 0;
 * iOS 26 itself is the owner's phone check. This zooms the page briefly from
 * script, as a small pinch: two frames
 * after leaving (the page underneath has painted), the viewport meta gets
 * initial-scale NUDGE_SCALE (the later key wins), the next frame its own
 * content back.
 * Why 1.02: iOS zooms the screen (its UI process, where a pinch acts) for a
 * script scale change only above about 0.01. iOS 16.4 Simulator, measured:
 * 1.001-1.009 re-render the page at the new scale but leave the screen as it
 * was; 1.011 and 1.02 zoom the screen. The page sees one frame at 1.02; the
 * screen shows the zoom for about 120 ms (a screen recording, V-1162 c2).
 * Zooming back from the top leaves the page 1 px down (screen and page agree),
 * which would frost the header and switch the status bar. A capture listener
 * on window (it runs before the header's own) puts the top back in that same
 * scroll event, once. It scrolls to -1, not 0: for a script scroll to 0 there,
 * WebKit moves the page but not the screen (measured: the screen stays 1 pt
 * down while the page reads 0, for a put-back 0-500 ms after the drift), so
 * page and screen would disagree; -1 moves the screen, which clamps it to the
 * top, and the page follows (both at 0, measured).
 * iOS only: `navigator.standalone` exists only in iOS/iPadOS Safari and its
 * Home Screen apps (see iosStandalone.ts). Limit: once the user has pinched in
 * this app session, WebKit ignores initial-scale changes until a relaunch.
 * Web-only: a native build drops it.
 */
export const NUDGE_SCALE = 1.02;
/** The most the zoom's return is taken to drift (measured: 1 px); more is the user's scroll. */
export const MAX_DRIFT_PX = 3;

export function nudgePageScale(): void {
  if (typeof document === "undefined" || typeof window === "undefined" || typeof requestAnimationFrame !== "function") return;
  if (typeof navigator === "undefined" || !("standalone" in navigator)) return;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (!meta) return;
  const own = meta.content;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (window.scrollY <= 0) {
        const stop = () => window.removeEventListener("scroll", keepTop, { capture: true });
        // The first move off the top decides, so a later scroll of the user's is never touched.
        function keepTop() {
          if (window.scrollY <= 0) return;
          stop();
          if (window.scrollY <= MAX_DRIFT_PX) window.scrollTo(window.scrollX, -1);
        }
        window.addEventListener("scroll", keepTop, { capture: true, passive: true });
        setTimeout(stop, 500);
      }
      meta.content = `${own}, initial-scale=${NUDGE_SCALE}`;
      requestAnimationFrame(() => {
        meta.content = own;
      });
    }),
  );
}
