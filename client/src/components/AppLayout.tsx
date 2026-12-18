import { useEffect, useLayoutEffect, useRef, useState, type SVGProps } from "react";
import { Link, Outlet, useLocation, useNavigationType } from "react-router-dom";
import { ageInMonths } from "@blw/shared";
import { useActiveBaby } from "../features/babies/useActiveBaby.js";
import { useAllergenProgress } from "../features/tracking/hooks.js";
import { TourProvider } from "../features/tour/TourProvider.js";
import { glowTiles, watchGlowScreens } from "../lib/glows.js";
import { timeOfDayGreeting } from "../lib/greeting.js";
import { watchScrollEdge } from "../lib/scrollEdge.js";
import { setStatusBarSurface } from "../theme.js";
import { BabyChip } from "./BabyChip.js";
import { BottomNav } from "./BottomNav.js";
import { OfflineBanner } from "./OfflineBanner.js";
import { UpdateCard } from "./UpdatePrompt.js";
import { CelebrationProvider } from "./ui/Celebration.js";
import { HeaderSlotContext } from "./ui/headerSlot.js";

// Small hand-drawn icons matching BottomNav's idiom: 24 viewBox, 1.8 stroke,
// rounded caps/joins, colored entirely via `currentColor`.
const ICON_PROPS: SVGProps<SVGSVGElement> = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};

function GearIcon() {
  return (
    <svg {...ICON_PROPS} width={20} height={20}>
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

// Small uppercase apricot label above the baby name (CSS uppercases it, so
// the copy stays "Good evening"). No sun/moon: direction A is emoji-free.
// Normal line height, as in A-Home: the body's 1.5 pushed the name 1.5px down.
const GREETING_CLASS =
  "text-[11px] leading-[normal] font-bold uppercase tracking-[0.14em] text-[var(--color-apricot-text)]";

function BabySwitcher() {
  const { babies, activeBaby, setActiveBabyId, isLoading } = useActiveBaby();
  // Item 680: rides on the allergen-progress query Home already fetches. An
  // older persisted cache has no foodsTried, so the suffix just stays hidden.
  const foodsTried = useAllergenProgress(activeBaby?.id).data?.foodsTried;

  // Item 770: no answer yet (incl. a cold load while the cache restores from
  // IndexedDB) is not "no babies"; it flashed "Add a baby" before the name.
  // An empty box, not null: the header is justify-between, so a lone gear
  // would jump to the left.
  if (isLoading) return <div />;

  if (babies.length === 0) {
    return (
      <Link
        to="/settings"
        className="text-sm font-medium underline underline-offset-2"
        style={{ color: "var(--color-accent)" }}
      >
        Add a baby
      </Link>
    );
  }

  const months = activeBaby ? ageInMonths(activeBaby.birthDate) : null;
  const ageLabel =
    months === null
      ? null
      : [
          months === 1 ? "1 month" : `${months} months`,
          typeof foodsTried === "number" ? `${foodsTried} ${foodsTried === 1 ? "food" : "foods"} tried` : null,
        ]
          .filter(Boolean)
          .join(" · ");

  // A single baby needs no picker — just show whose data is on screen,
  // with a friendly greeting above it.
  if (babies.length === 1) {
    return (
      <div className="flex flex-col">
        <span className={GREETING_CLASS}>{timeOfDayGreeting()}</span>
        {/* The age sits beside the name, not inside it, so it stays Plus Jakarta Sans. */}
        {/* Wraps the age under a long name instead of squeezing the name mid-word (680 B1). */}
        <div className="flex flex-wrap items-baseline gap-x-2.5">
          <span className="font-display text-[var(--color-text)]">{activeBaby?.name}</span>
          {ageLabel ? <span className="text-sm whitespace-nowrap text-[var(--color-text-muted)]">{ageLabel}</span> : null}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <span className={GREETING_CLASS}>{timeOfDayGreeting()}</span>
      {/* A select can't wrap, so a long name would push the gear off screen
          (680 B1). The name is drawn as wrapping text, as for one baby, and
          the real select lies invisibly over the row, as in BabyChip; the
          label draws the focus ring the hidden select can't. */}
      <label className="relative flex flex-wrap items-baseline gap-x-2.5 rounded-[var(--radius-sm)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--color-accent)]">
        <span className="sr-only">Active baby</span>
        <span aria-hidden="true" className="font-display text-[var(--color-text)]">
          {activeBaby?.name}
        </span>
        {ageLabel ? <span className="text-sm whitespace-nowrap text-[var(--color-text-muted)]">{ageLabel}</span> : null}
        <select
          data-no-focus-ring
          className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
          value={activeBaby?.id ?? ""}
          onChange={(event) => {
            setActiveBabyId(event.target.value || null);
          }}
        >
          {babies.map((baby) => (
            <option key={baby.id} value={baby.id}>
              {baby.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

function CalendarIcon() {
  return (
    <svg {...ICON_PROPS} width={20} height={20}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </svg>
  );
}

/** Ledger 904 (CD-Home-No-Plan): the meal plan, beside the gear. Ledger 953:
 * on every page, except inside the planner itself. */
function PlanLink() {
  return (
    <Link
      to="/plan"
      aria-label="Meal Plan"
      className="flex min-h-11 min-w-11 items-center justify-center text-[var(--color-icon)] transition-colors duration-[var(--duration-fast)] hover:text-[var(--color-accent)]"
    >
      <CalendarIcon />
    </Link>
  );
}

// Replaces the old initial-circle avatar menu: sign-out now lives on the
// Settings page itself, so the header just needs a direct link there.
function SettingsLink() {
  return (
    <Link
      to="/settings"
      aria-label="Settings"
      className="flex min-h-11 min-w-11 items-center justify-center text-[var(--color-icon)] transition-colors duration-[var(--duration-fast)] hover:text-[var(--color-accent)]"
    >
      <GearIcon />
    </Link>
  );
}

/** Whether the header offers the calendar (ledger 953): everywhere but the
 * Meal Plan and its own pages (Plan a meal, Daily meals). */
export function showsPlanLink(pathname: string): boolean {
  return pathname !== "/plan" && !pathname.startsWith("/plan/");
}

/** A top padding of `base` plus the iOS safe area: 0 under today's opaque
 * status bar (ledger 869), the clock's height in installs from before it,
 * whose black-translucent status bar draws the page under the clock. The header
 * below uses it; screens outside this layout get theirs from App's
 * OutsideAppLayout (ledger 851). */
export function safeTop(base: string, clearance: "--top-edge-clearance" | "--top-edge-clearance-slim" = "--top-edge-clearance"): string {
  return `calc(${base} + env(safe-area-inset-top) + var(${clearance}))`;
}

/**
 * Whether a route change should start at the top of the page. Forward
 * navigation (tapping into an article, a food, a recipe) should — the page
 * scrolls the window, so a tap deep in a list would otherwise land the new
 * page already scrolled down. Back/forward (POP) lands where that page was
 * left (useScrollToTopOnPathChange puts it back).
 */
export function shouldScrollToTop(navigationType: "PUSH" | "POP" | "REPLACE"): boolean {
  return navigationType !== "POP";
}

/** Ledger 1181: where each history entry (React Router's location key) was left. In memory: after a relaunch, Back lands at the top. */
const savedScroll = new Map<string, number>();
/** Frames a Back waits for its page to grow tall enough (data still arriving), then lands as far as the page goes. */
export const RESTORE_MAX_FRAMES = 30;

/**
 * Applies shouldScrollToTop on every path change, and on Back/forward puts
 * the page back where it was left. Used by AppLayout and by App's
 * OutsideAppLayout, so a screen outside AppLayout does not open at the scroll
 * position of the page before it (ledger 851: Settings → Sign out).
 *
 * Ledger 1181 (and 1162): the app restores the scroll, not the browser. iOS
 * WebKit restores it at popstate, while the page being left is still on
 * screen; from a page too short to scroll (a storage item, cook mode) it
 * cannot move, and WebKit goes on drawing for the offset it aimed at: the
 * sticky header and the docked filter strip (and, scrolled further, the top
 * of the page) stay blank, on every tab after it too, until the next scroll.
 * A scroll from here, once the page has rendered, is a real one that the
 * screen follows (iOS 16.4 installed-app host: 0/38 blank, was 11/38).
 */
export function useScrollToTopOnPathChange(): void {
  const { pathname, key } = useLocation();
  const navigationType = useNavigationType();
  // Read through refs so the effect keys on the PATH alone — a ?tab=
  // change on the same page keeps its scroll position.
  const navigationTypeRef = useRef(navigationType);
  navigationTypeRef.current = navigationType;
  const keyRef = useRef(key);
  keyRef.current = key;
  useLayoutEffect(() => {
    // Guarded: layouts are also exercised outside a browser (the node-env
    // test suite calls them as functions).
    if (typeof window === "undefined") return;
    if (shouldScrollToTop(navigationTypeRef.current)) {
      window.scrollTo(0, 0);
      return;
    }
    const target = savedScroll.get(keyRef.current) ?? 0;
    let frames = 0;
    let id = 0;
    const land = () => {
      // The root's own scroll height against the window: the most WebKit scrolls to.
      const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      if (max >= target || frames++ >= RESTORE_MAX_FRAMES) window.scrollTo(window.scrollX, Math.min(target, max));
      else id = requestAnimationFrame(land);
    };
    land();
    return () => cancelAnimationFrame(id);
  }, [pathname]);
  // Every scroll is saved for the entry on screen. Layout effects (here and
  // above) swap the entry in the same commit as the page, before the next
  // scroll event: the jump a shorter next page causes (or leaving the layout,
  // for cook mode) is never saved as the last page's. A new entry starts
  // with where it is (1181e: a ?date= replace on the Plan, never scrolled,
  // is Back's target too); declared after the path effect, so a new path
  // has already gone to the top (or a Back landed) when that is read.
  useLayoutEffect(() => {
    if (typeof window === "undefined") return;
    window.history.scrollRestoration = "manual";
    if (!savedScroll.has(key)) savedScroll.set(key, window.scrollY);
    const save = () => savedScroll.set(key, window.scrollY);
    window.addEventListener("scroll", save, { passive: true });
    return () => window.removeEventListener("scroll", save);
  }, [key]);
}

/**
 * Ledger 1078: the soft glow behind every page (round 15), the app's own
 * tokens on About's mechanism: sea top centre and apricot low right, then sea
 * left and apricot right, repeated down the page as far as the page goes
 * (lib/glows.ts watchGlowScreens counts the screens).
 */
export const APP_GLOW_PLACES = [
  { sea: "50% 22%", apricot: "86% 82%" },
  { sea: "6% 26%", apricot: "94% 82%" },
] as const;

export function AppLayout() {
  const location = useLocation();
  useScrollToTopOnPathChange();
  // Home keeps its tall greeting header; every other page gets one slim row
  // whose left slot receives the page's Back/Close button (item 654).
  const isHome = location.pathname === "/";
  // A ref callback into state: set in the commit phase, so the button moves
  // into the header before the first paint (no inline flash).
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);
  // Ledger 1079: clear at the top, frosted once content scrolls under it.
  // Ledger 1090: the status bar above it follows (theme.ts STATUS_BAR).
  const headerRef = useRef<HTMLElement>(null);
  useEffect(
    () =>
      headerRef.current
        ? watchScrollEdge(headerRef.current, window, false, (under) => {
            setStatusBarSurface(under ? "frost" : "top");
          })
        : undefined,
    [],
  );
  // Ledger 1078: as many screens of glow as the page is tall (3 = the first
  // screen and its neighbours, until it is measured).
  const groundRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const [glowCount, setGlowCount] = useState(3);
  useEffect(
    () => (groundRef.current && screenRef.current ? watchGlowScreens(groundRef.current, screenRef.current, setGlowCount) : undefined),
    [],
  );

  return (
    <CelebrationProvider>
      {/* The tour lives here rather than in App so it can open over any
          authenticated page, keep the chrome behind it, and leave the parent
          exactly where they were when it closes. */}
      <TourProvider>
        {/* The shell column is at least a viewport tall so the sticky nav at
            its end sits on the bottom edge of even a short page. `min-h-screen`
            (100vh) is the fallback; `min-h-[100dvh]` tracks the collapsing
            mobile URL bar and wins where `dvh` is understood. The @supports
            wrapper is what makes it win: Tailwind v4 emits the bare
            `.min-h-[100dvh]` rule BEFORE `.min-h-screen`, so an unwrapped pair
            would leave 100vh overriding the dvh one it is meant to back up.
            No bottom padding reservation any more — the nav is in flow and
            occupies its own space (item 379). */}
        {/* Ledger 1078: the glow ground, full-bleed behind the column (no
            fixed anything, iOS); it also gives the text inks their on-glass
            shades (index.css .app-ground). */}
        <div ref={groundRef} className="app-ground" style={glowTiles("app", APP_GLOW_PLACES, glowCount)}>
          <div className="mx-auto flex min-h-screen supports-[height:100dvh]:min-h-[100dvh] max-w-lg flex-col">
            {/* z-20, not z-10 (item 674): card action rows are `relative z-10`
                and come later in the tree, so at a tie they painted over the
                header when scrolled under it (reduced motion, where
                .page-transition leaves no stacking context). Menu (z-20) and
                Sheet/Dialog (z-30) portal to body, after the header, so they
                still float above it. */}
            <header
              ref={headerRef}
              // Home tops the gear with the greeting, as A-Home does. Ledger
              // 1079: no fill or line at the top, the glow shows through; frosted
              // (index.css .app-frost-edge) once content scrolls under it.
              className={`app-frost app-frost-edge sticky top-0 z-20 flex justify-between gap-3 px-4 ${isHome ? "items-start py-2.5" : "items-center py-1"}`}
              style={{
                // Ledger 898: the slim header needs more room to clear iOS's top blur.
                paddingTop: isHome ? safeTop("1.125rem") : safeTop("0.25rem", "--top-edge-clearance-slim"),
              }}
            >
              {isHome ? (
                <>
                  <BabySwitcher />
                  <div className="flex shrink-0 items-center">
                    <PlanLink />
                    <SettingsLink />
                  </div>
                </>
              ) : (
                <>
                  {/* Item 692: [back/X][chip] on the left, the gear on the
                      right. The slot is `contents`, so with no button in it (tab
                      pages) it takes no space and the chip starts at 16px; the
                      44px gear keeps the row 52px tall. */}
                  <div className="flex min-w-0 items-center gap-0.5">
                    <div ref={setHeaderSlot} className="contents" />
                    <BabyChip />
                  </div>
                  {/* Ledger 953: [calendar][gear] as on Home; the chip gives way. */}
                  <div className="flex shrink-0 items-center">
                    {showsPlanLink(location.pathname) && <PlanLink />}
                    <SettingsLink />
                  </div>
                </>
              )}
              <UpdateCard />
            </header>
            <OfflineBanner />

            <main className="scroll-momentum flex-1">
              <div key={location.pathname} className="page-transition">
                <HeaderSlotContext.Provider value={headerSlot}>
                  <Outlet />
                </HeaderSlotContext.Provider>
              </div>
            </main>
            <BottomNav />
          </div>
          {/* The glows' screen (100svh) in px, for watchGlowScreens: out of
              flow at the page top, never seen. */}
          <div ref={screenRef} aria-hidden="true" className="pointer-events-none invisible absolute top-0 h-[100svh] w-0" />
        </div>
      </TourProvider>
    </CelebrationProvider>
  );
}
