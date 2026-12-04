/**
 * Ledger 1162, UNPROVEN until the owner's phone check: in the iOS 26 installed
 * app the app header was not drawn after leaving cook mode by its X (its box in
 * place, nothing painted in it) until a pinch zoom brought it back; scrolling
 * did not. A pinch is a page-scale change, so this makes one from script: two
 * frames after leaving (the page underneath has painted), one frame at
 * initial-scale 1.001 (the later key wins), then the page's own viewport again.
 * iOS 16.4 WebKit, measured: visualViewport.scale 1.001 then 1, layout and
 * scroll unchanged. The item 379 nudge (a scrollTo where the page already is)
 * cannot do this: WebKit returns early from scrollTo(0, 0) at the top, which
 * is where the recipe page lands.
 * iOS only: `navigator.standalone` exists only in iOS/iPadOS Safari and its
 * Home Screen apps (see iosStandalone.ts). Web-only: a native build drops it.
 */
export function nudgePageScale(): void {
  if (typeof document === "undefined" || typeof requestAnimationFrame !== "function") return;
  if (typeof navigator === "undefined" || !("standalone" in navigator)) return;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (!meta) return;
  const own = meta.content;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      meta.content = `${own}, initial-scale=1.001`;
      requestAnimationFrame(() => {
        meta.content = own;
      });
    }),
  );
}
