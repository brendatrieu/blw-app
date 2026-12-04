/**
 * Ledger 1162, UNPROVEN until the owner's phone check (never reproduced): in the
 * iOS 26 installed app the app header was not drawn after leaving cook mode by
 * its X (its box in place, nothing painted in it) until a pinch brought it
 * back; scrolling did not. This zooms the page for one frame from script, as a
 * small pinch: two frames after leaving (the page underneath has painted), the
 * viewport meta gets initial-scale NUDGE_SCALE (the later key wins), the next
 * frame its own content back.
 * Why 1.02: iOS zooms the screen (its UI process, where a pinch acts) for a
 * script scale change only above about 0.01. iOS 16.4 Simulator, measured:
 * 1.001-1.009 re-render the page at the new scale but leave the screen as it
 * was (visualViewport.width stays 430); 1.011 and 1.02 zoom the screen
 * (width 425 / 422, content near the right edge about 3-4 pt over) for one or
 * two frames, then scale 1 and width 430 again.
 * Zooming back from the top leaves the page 1 px down, which would frost the
 * header and switch the status bar; a capture listener on window (it runs
 * before the header's own) puts the top back within that same scroll event.
 * iOS only: `navigator.standalone` exists only in iOS/iPadOS Safari and its
 * Home Screen apps (see iosStandalone.ts). Limit: once the user has pinched in
 * this app session, WebKit ignores initial-scale changes until a relaunch.
 * Web-only: a native build drops it.
 */
export const NUDGE_SCALE = 1.02;

export function nudgePageScale(): void {
  if (typeof document === "undefined" || typeof window === "undefined" || typeof requestAnimationFrame !== "function") return;
  if (typeof navigator === "undefined" || !("standalone" in navigator)) return;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (!meta) return;
  const own = meta.content;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (window.scrollY <= 0) {
        const keepTop = () => {
          if (window.scrollY > 0 && window.scrollY <= 3) window.scrollTo(window.scrollX, 0);
        };
        window.addEventListener("scroll", keepTop, { capture: true, passive: true });
        setTimeout(() => window.removeEventListener("scroll", keepTop, { capture: true }), 500);
      }
      meta.content = `${own}, initial-scale=${NUDGE_SCALE}`;
      requestAnimationFrame(() => {
        meta.content = own;
      });
    }),
  );
}
