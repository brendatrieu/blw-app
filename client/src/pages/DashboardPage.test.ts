import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { ALLERGEN_MAINTENANCE_DAYS, type AllergenProgressItem, type Baby, type StorageItem } from "@blw/shared";
import { babyKeys } from "../features/babies/api.js";
import { storageKeys } from "../features/storage/hooks.js";
import { trackingKeys } from "../features/tracking/hooks.js";
import { CARD_ROW_DIVIDER } from "../components/ui/Card.js";
import { DashboardPage, HOME_STORAGE_LIMIT, REMINDERS_END_DIVIDER, REMINDERS_LIMIT, reminderRows } from "./DashboardPage.js";
import { localDate, type MealItem, type PlanResponse } from "@blw/shared";
import { CelebrationProvider } from "../components/ui/Celebration.js";
import { planKeys } from "../features/plan/hooks.js";
import { deviceTimeZone, weekOf } from "../features/plan/plan.js";

/** The markup minus the swipe track's off-screen (`inert`) slides (item 775):
 * what Home shows. Every page of a paged list is rendered, one slide each. */
function shown(html: string): string {
  let out = html;
  for (let at = out.indexOf(' inert=""'); at >= 0; at = out.indexOf(' inert=""')) {
    const start = out.lastIndexOf("<div", at);
    const tags = /<\/?div\b/g;
    tags.lastIndex = start;
    let depth = 0;
    let end = out.length;
    for (let tag; (tag = tags.exec(out)); ) {
      depth += tag[0] === "<div" ? 1 : -1;
      if (depth === 0) {
        end = out.indexOf(">", tag.index) + 1;
        break;
      }
    }
    out = out.slice(0, start) + out.slice(end);
  }
  return out;
}

// SPEC §5 (ledger 904): the plan card (Up next since ledger 945, was Today's plan) sits first on Home once today's
// plan has loaded; with nothing planned it offers Plan today (ledger 948). Until then Home is what it was.
describe("DashboardPage with a meal plan", () => {
  const baby: Baby = {
    id: "baby-1",
    name: "Baby",
    birthDate: "2026-01-01",
    notes: null,
    archived: false,
    archivedAt: null,
    createdAt: "2026-01-01T00:00:00.000Z",
  };
  const today = localDate(new Date(), deviceTimeZone());
  const week = weekOf(today);
  const egg = { kind: "food" as const, id: "00000000-0000-4000-8000-000000000009", food: { id: "f-egg", slug: "egg", name: "Egg", category: "dairy" as const, emoji: null } };
  const day = (items: PlanResponse["days"][number]["meals"][number]["items"], planned = true): PlanResponse => ({
    today,
    dailyMeals: [],
    days: [{ date: today, planned, meals: [{ slotId: "00000000-0000-4000-8000-000000000001", name: "Breakfast", time: null, position: 0, served: null, items }] }],
  });
  function home(plan: PlanResponse | undefined): string {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData(babyKeys.list(false), [baby]);
    queryClient.setQueryData(storageKeys.list("active"), { items: [] });
    queryClient.setQueryData(trackingKeys.allergenProgress(baby.id), { items: [] });
    queryClient.setQueryData([...trackingKeys.meals(baby.id), { limit: 100 }], { items: [] });
    if (plan) queryClient.setQueryData(planKeys.range(baby.id, week[0]!, week[6]!), plan);
    return renderToString(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(CelebrationProvider, null, createElement(MemoryRouter, null, createElement(DashboardPage, null))),
      ),
    );
  }

  it("puts the plan card, titled Up next (ledger 945), first, above Log meal / Add to storage, when today has something planned", () => {
    const html = home(day([egg]));
    expect(html).toContain('<section class="app-card rounded-[var(--radius-lg)]');
    expect(html).toMatch(/aria-labelledby="up-next"[^>]*><div class="flex items-center justify-between px-4"><h2 id="up-next" class="[^"]*">Up next<\/h2>/);
    expect(html).not.toContain("Today&#x27;s plan");
    expect(html).toContain('aria-label="Serve Breakfast"');
    expect(html.indexOf('id="up-next"')).toBeLessThan(html.indexOf(">Log meal<"));
  });

  it("is exactly the Home it was while the plan isn't in yet; nothing planned today (a day that only follows Daily meals) is Up next with Plan today, first (ledger 948)", () => {
    const before = home(undefined);
    expect(before).not.toContain('id="up-next"');
    const html = home(day([], false));
    expect(html).toContain(">Up next</h2>");
    expect(html).toContain(">Nothing planned for today.</p>");
    expect(html).toMatch(new RegExp(`href="/plan\\?date=${today}"[^>]*>Plan today</a>`));
    expect(html.indexOf('id="up-next"')).toBeLessThan(html.indexOf(">Log meal<"));
    // Everything else on Home is as it was.
    const card = html.slice(html.indexOf('<section class="app-card rounded-[var(--radius-lg)]'), html.indexOf("</section>") + "</section>".length);
    expect(html.replace(card, "")).toBe(before);
  });

  it("a saved day with nothing planned or served yet is Up next's Nothing planned for today with Plan today, not its empty meals (ledger 1177d, was 927)", () => {
    const html = home(day([]));
    expect(html).toContain(">Up next</h2>");
    expect(html).toContain(">Nothing planned for today.</p>");
    expect(html).toMatch(new RegExp(`href="/plan\\?date=${today}"[^>]*>Plan today</a>`));
    expect(html).not.toContain(">Plan this meal</a>");
    expect(html).not.toContain('aria-label="Serve Breakfast"');
  });
});

describe("DashboardPage", () => {
  it("renders without throwing (no active baby yet, in the loading/empty states)", () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const html = renderToString(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(MemoryRouter, null, createElement(DashboardPage, null)),
      ),
    );
    // With no babies loaded yet the page is in its loading skeleton state —
    // this is primarily a smoke test that the new sheet-based wiring doesn't
    // crash render, matching the loading branch already covered elsewhere.
    expect(typeof html).toBe("string");
  });

  it("renders an Expiring soon row's Actions menu trigger once a baby and a storage item are loaded", () => {
    const baby: Baby = {
      id: "baby-1",
      name: "Baby",
      birthDate: "2026-01-01",
      notes: null,
      archived: false,
      archivedAt: null,
      createdAt: "2026-01-01T00:00:00.000Z",
    };
    const item: StorageItem = {
      id: "11111111-1111-1111-1111-111111111111",
      label: null,
      foods: [{ id: "food-1", slug: "avocado", name: "Avocado", emoji: null }],
      recipeId: null,
      recipeTitle: null,
      preparedAt: "2026-08-20T10:00:00.000Z",
      location: "fridge",
      status: "active",
      statusChangedAt: "2026-08-20T10:00:00.000Z",
      expiresAt: new Date(Date.now() + 30 * 60 * 60 * 1000).toISOString(),
      useSoon: false,
      expired: false,
      quantityNote: null,
      servingsTotal: null,
      servingsLeft: null,
      bestBy: null,
      notes: null,
    };

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData(babyKeys.list(false), [baby]);
    queryClient.setQueryData(storageKeys.list("active"), { items: [item] });
    queryClient.setQueryData(trackingKeys.allergenProgress(baby.id), { items: [] });
    queryClient.setQueryData([...trackingKeys.meals(baby.id), { limit: 100 }], { items: [] });

    const html = renderToString(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(MemoryRouter, null, createElement(DashboardPage, null)),
      ),
    );

    // Item 660: each Home kebab is named after its row (no two "Actions").
    expect(html).toContain('aria-label="Avocado actions"');
    expect(html).not.toContain('aria-label="Actions"');
    expect(html).toContain('aria-haspopup="menu"');
  });

  it("titles the storage section 'Storage' (no See all: item 694), and no leftover greeting card", () => {
    const baby: Baby = {
      id: "baby-1",
      name: "Baby",
      birthDate: "2026-01-01",
      notes: null,
      archived: false,
      archivedAt: null,
      createdAt: "2026-01-01T00:00:00.000Z",
    };
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData(babyKeys.list(false), [baby]);
    queryClient.setQueryData(storageKeys.list("active"), { items: [] });
    queryClient.setQueryData(trackingKeys.allergenProgress(baby.id), { items: [] });
    queryClient.setQueryData([...trackingKeys.meals(baby.id), { limit: 100 }], { items: [] });

    const html = renderToString(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(MemoryRouter, null, createElement(DashboardPage, null)),
      ),
    );

    expect(html).toContain(">Storage<");
    // Food log's See all; Storage's became the pager, hidden with nothing to page.
    expect(html).toContain(">See all<");
    expect(html).not.toMatch(/<a [^>]*href="\/storage"[^>]*>See all</);
    expect(html).not.toContain("storage items");
    // Item 696: the row is the heading's height either way (no 44px floor),
    // so the heading sits 10px above its card as in A-Home.
    expect(html).toContain('<div class="flex items-center justify-between"><h2 class="font-h2 text-[var(--color-text)]">Storage</h2><div class="-my-[9.5px]"></div></div>');
    expect(html).not.toContain("min-h-11 items-center justify-between");
    // The Ladder link keeps its 44px target but overhangs the row instead of growing it.
    expect(html).toMatch(/<div class="-my-\[9\.5px\]"><a [^>]*class="inline-flex min-h-11 [^"]*"[^>]*>Ladder/);
    expect(html).not.toContain("Expiring soon");
    expect(html).not.toContain("See storage");
    expect(html).not.toContain("👋");
    expect(html).not.toContain("months old");
    // The shared section heading, 10px under it (item 649); A-Home's main
    // padding 6px 16px 16px and 18px between sections (item 681).
    expect(html).toMatch(/^<div class="flex flex-col gap-\[18px\] px-4 pt-1\.5 pb-4">/);
    for (const title of ["Storage", "Allergens", "Food log"]) {
      expect(html, title).toContain(`<h2 class="font-h2 text-[var(--color-text)]">${title}</h2>`);
    }
    expect(html.match(/<section class="flex flex-col gap-2\.5">/g)?.length).toBeGreaterThanOrEqual(3);
  });

  it("pages Home three storage items and three meals at a time: ‹ › on both, See all on Food log only (item 694)", () => {
    const baby: Baby = {
      id: "baby-1",
      name: "Baby",
      birthDate: "2026-01-01",
      notes: null,
      archived: false,
      archivedAt: null,
      createdAt: "2026-01-01T00:00:00.000Z",
    };
    const storageItem = (i: number): StorageItem => ({
      id: `storage-${i}`,
      label: null,
      foods: [{ id: `food-${i}`, slug: "avocado", name: `Storage food ${i}`, emoji: null }],
      recipeId: null,
      recipeTitle: null,
      preparedAt: "2026-08-20T10:00:00.000Z",
      location: "fridge",
      status: "active",
      statusChangedAt: "2026-08-20T10:00:00.000Z",
      expiresAt: "2099-08-23T10:00:00.000Z",
      useSoon: false,
      expired: false,
      quantityNote: null,
      servingsTotal: null,
      servingsLeft: null,
      bestBy: null,
      notes: null,
    });
    const meal = (i: number): MealItem => ({
      id: `meal-${i}`,
      babyId: baby.id,
      servedAt: new Date(2026, 7, 26 - i, 12, 0).toISOString(),
      reactionNote: null,
      notes: null,
      recipeId: null,
      recipeTitle: null,
      foods: [{ id: `food-${i}`, slug: "avocado", name: `Meal food ${i}`, category: "fruit", storageItemId: null }],
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData(babyKeys.list(false), [baby]);
    queryClient.setQueryData(storageKeys.list("active"), { items: Array.from({ length: 5 }, (_, i) => storageItem(i)) });
    queryClient.setQueryData(trackingKeys.allergenProgress(baby.id), { items: [] });
    queryClient.setQueryData([...trackingKeys.meals(baby.id), { limit: 100 }], {
      items: Array.from({ length: 5 }, (_, i) => meal(i)),
    });

    const all = renderToString(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(MemoryRouter, null, createElement(DashboardPage, null)),
      ),
    );
    const html = shown(all);
    // Every page is rendered, the rest on inert slides.
    expect(all).toContain("Storage food 3");

    expect(HOME_STORAGE_LIMIT).toBe(3);
    expect((html.match(/href="\/storage\/storage-/g) ?? []).length).toBe(3);
    expect(html).not.toContain("Storage food 3");
    // Ledger 1121: a Home row opens the meal in a sheet; Edit is in its kebab.
    expect((html.match(/<button type="button" aria-haspopup="dialog"/g) ?? []).length).toBe(3);
    expect(html).not.toMatch(/<a [^>]*href="\/log-meal\?edit=meal-/);
    expect(html).not.toContain("Meal food 3");
    expect(html).not.toMatch(/<a [^>]*href="\/storage"[^>]*>See all</);
    expect(html).toMatch(/<a [^>]*href="\/meals"[^>]*>See all<span aria-hidden="true">\u00a0›<\/span><\/a>/);
    for (const noun of ["storage items", "meals"]) {
      // Page one: ‹ dimmed (aria-disabled keeps focus on it), › live.
      expect(html, noun).toMatch(new RegExp(`<button [^>]*aria-label="Previous ${noun}" aria-disabled="true">`));
      expect(html, noun).toMatch(new RegExp(`<button [^>]*aria-label="Next ${noun}">`));
    }
    // Shown twice; each pager also reserves its widest labels unseen (ledger 1145).
    expect(html.match(/<span (?!aria-hidden)[^>]*>1–3 of 5</g)).toHaveLength(2);
    expect(html.match(/<span aria-hidden="true" class="invisible [^"]*">(1–3|4–5) of 5</g)).toHaveLength(4);
    // The ranges are announced (item 775), not the rows.
    expect(html.match(/<span aria-live="polite"[^>]*>1–3 of 5</g)).toHaveLength(2);
    expect(html).not.toMatch(/<ul [^>]*aria-live/);
    // Storage's and Food log's tracks bleed 8px so their cards keep their shadow (item 775).
    expect(html.match(/overscroll-x-contain -mx-2 -mb-2"><div class="w-full shrink-0 snap-start snap-always px-2 pb-2">/g)).toHaveLength(2);
    // Storage: [h2][pager]; Food log: [h2][pager][See all], wrapping under the heading at 320px.
    // Item 696: rows are the heading's height; the controls' 44px targets overhang them.
    expect(html).toMatch(/<div class="flex items-center justify-between"><h2 [^>]*>Storage<\/h2><div class="-my-\[9\.5px\]"><div class="-mr-2 flex shrink-0 items-center">/);
    expect(html).toMatch(
      /<div class="flex flex-wrap items-center justify-between gap-x-2"><h2 [^>]*>Food log<\/h2><div class="ml-auto flex shrink-0 items-center gap-2 -my-\[9\.5px\]"><div class="-mr-2 [^"]*">(?:(?!<\/div>).)*<\/div><a [^>]*href="\/meals"/s,
    );
    // Item 664: Home's food log is the grouped one.
    expect(html).toContain('aria-label="Meal food 0 actions"');
  });
});

// Item 333: Home shows the top three of the SAME ordered list the Storage
// tab does, because the order now lives in `useStorageItems`' select rather
// than in either page — so "the three most urgent" can't mean two things.
describe("DashboardPage storage ordering (item 333)", () => {
  it("takes its top three from the freshness order, not the cache's order", () => {
    const baby: Baby = {
      id: "baby-1",
      name: "Baby",
      birthDate: "2026-01-01",
      notes: null,
      archived: false,
      archivedAt: null,
      createdAt: "2026-01-01T00:00:00.000Z",
    };
    const hoursOut = (hours: number) => new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
    const today = new Date();
    const ymdToday = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(
      today.getDate(),
    ).padStart(2, "0")}`;
    const base: Omit<StorageItem, "id" | "label" | "expiresAt" | "bestBy"> = {
      foods: [],
      recipeId: null,
      recipeTitle: null,
      preparedAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
      location: "fridge",
      status: "active",
      statusChangedAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
      useSoon: false,
      expired: false,
      quantityNote: null,
      servingsTotal: null,
      servingsLeft: null,
      notes: null,
    };
    const items: StorageItem[] = [
      { ...base, id: "s-far", label: "Five days of window", expiresAt: hoursOut(120), bestBy: null },
      { ...base, id: "s-mid", label: "Three days of window", expiresAt: hoursOut(72), bestBy: null },
      { ...base, id: "s-near", label: "Thirty hours of window", expiresAt: hoursOut(30), bestBy: null },
      // Best by today ends at the next local midnight: at most 24h out,
      // whatever time this runs — so it is always first.
      { ...base, id: "s-first", label: "Best by today", expiresAt: hoursOut(120), bestBy: ymdToday },
    ];

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData(babyKeys.list(false), [baby]);
    queryClient.setQueryData(storageKeys.list("active"), { items });
    queryClient.setQueryData(trackingKeys.allergenProgress(baby.id), { items: [] });
    queryClient.setQueryData([...trackingKeys.meals(baby.id), { limit: 100 }], { items: [] });

    const html = shown(
      renderToString(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(MemoryRouter, null, createElement(DashboardPage, null)),
        ),
      ),
    );

    const order = ["s-first", "s-near", "s-mid", "s-far"]
      .map((id) => ({ id, at: html.indexOf(`/storage/${id}`) }))
      .filter((entry) => entry.at >= 0)
      .sort((a, b) => a.at - b.at)
      .map((entry) => entry.id);
    expect(order).toEqual(["s-first", "s-near", "s-mid"]);
    // The five-day item is the one the HOME_STORAGE_LIMIT slice drops — it
    // would have survived under the cache's own order.
    expect(html).not.toContain("Five days of window");
  });
});


// Items 660-664: the "Today" layout per A-Home.
describe("DashboardPage Today layout (items 660-664)", () => {
  const BABY: Baby = {
    id: "baby-1",
    name: "Baby",
    birthDate: "2026-01-01",
    notes: null,
    archived: false,
    archivedAt: null,
    createdAt: "2026-01-01T00:00:00.000Z",
  };
  const hoursOut = (hours: number) => new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();

  function stored(id: string, overrides: Partial<StorageItem> = {}): StorageItem {
    return {
      id,
      label: null,
      foods: [{ id: `food-${id}`, slug: "sweet-potato", name: `Food ${id}`, emoji: null }],
      recipeId: null,
      recipeTitle: null,
      preparedAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
      location: "fridge",
      status: "active",
      statusChangedAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
      expiresAt: hoursOut(24 * 10),
      useSoon: false,
      expired: false,
      quantityNote: null,
      servingsTotal: null,
      servingsLeft: null,
      bestBy: null,
      notes: null,
      ...overrides,
    };
  }
  const useSoon = (id: string, overrides: Partial<StorageItem> = {}) =>
    stored(id, { useSoon: true, expiresAt: hoursOut(20), ...overrides });

  function agoIso(days: number): string {
    const d = new Date();
    d.setDate(d.getDate() - days);
    return d.toISOString();
  }

  /** An established allergen last met `days` ago, with the server's `dueAt`. */
  function allergen(slug: string, days: number, status: AllergenProgressItem["status"] = "established"): AllergenProgressItem {
    const last = agoIso(days);
    return {
      allergenSlug: slug,
      allergenName: slug[0]!.toUpperCase() + slug.slice(1),
      introGuidance: "Guidance.",
      exposures: 3,
      firstAt: last,
      lastServedAt: last,
      establishedAt: null,
      lastExposureAt: last,
      reactionNotedAt: null,
      dueAt:
        status === "established"
          ? new Date(Date.parse(last) + ALLERGEN_MAINTENANCE_DAYS * 24 * 60 * 60 * 1000).toISOString()
          : null,
      status,
      overridden: false,
    };
  }
  const due = (slug: string) => allergen(slug, ALLERGEN_MAINTENANCE_DAYS + 2);

  function render({
    storage = [],
    allergens = [],
    meals = [],
    offScreen = false,
  }: {
    /** Keep the off-screen slides too (item 781 reads a later page). */
    offScreen?: boolean;
    storage?: StorageItem[] | null;
    allergens?: AllergenProgressItem[] | null;
    meals?: MealItem[];
  }): string {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData(babyKeys.list(false), [BABY]);
    if (storage) queryClient.setQueryData(storageKeys.list("active"), { items: storage });
    if (allergens) queryClient.setQueryData(trackingKeys.allergenProgress(BABY.id), { items: allergens });
    queryClient.setQueryData([...trackingKeys.meals(BABY.id), { limit: 100 }], { items: meals });
    const html = renderToString(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(MemoryRouter, null, createElement(DashboardPage, null)),
      ),
    );
    return offScreen ? html : shown(html);
  }

  /** The Reminders card's own markup, or null when it is not rendered. */
  function remindersCard(html: string): string | null {
    const start = html.indexOf('aria-labelledby="reminders"');
    if (start === -1) return null;
    return html.slice(start, html.indexOf("</section>", start));
  }

  describe("Reminders (item 660)", () => {
    it("is hidden when nothing is due — no card, no old 'N allergens due' line", () => {
      const html = render({ storage: [stored("fresh")], allergens: [allergen("peanut", 1), allergen("egg", 3, "started")] });
      expect(remindersCard(html)).toBeNull();
      expect(html).not.toContain("Reminders");
      expect(html).not.toContain("due for a serve");
    });

    it("is hidden while either list is still loading", () => {
      expect(remindersCard(render({ storage: [useSoon("a")], allergens: null }))).toBeNull();
      expect(remindersCard(render({ storage: null, allergens: [due("peanut")] }))).toBeNull();
    });

    it("comes first, under an apricot uppercase 'Reminders' label, above the two buttons", () => {
      const html = render({ storage: [useSoon("a")] });
      const card = remindersCard(html)!;
      expect(card).toContain(
        '<h2 id="reminders" class="text-[11px] leading-[normal] font-bold uppercase tracking-[0.14em] text-[var(--color-apricot-text)]">Reminders</h2>',
      );
      expect(html.indexOf("reminders")).toBeLessThan(html.indexOf('href="/log-meal"'));
      expect(html.indexOf('href="/log-meal"')).toBeLessThan(html.indexOf(">Storage<"));
    });

    it("spaces like A-Home: label 16px down, 10px to each plate, 12px under the last (item 681)", () => {
      const html = render({ storage: [useSoon("a"), useSoon("b"), useSoon("c"), useSoon("d")] });
      const card = remindersCard(html)!;
      // Item 709: px-0.5 on the card + pl-3.5/px-3.5 inside keep the label and
      // plates 16px in (2 + 14) and the kebab 6px in (2 + pr-1).
      expect(html).toMatch(/<section class="[^"]*flex flex-col px-0\.5 pt-4 pb-0\.5" aria-labelledby="reminders"|aria-labelledby="reminders" class="[^"]*flex flex-col px-0\.5 pt-4 pb-0\.5"/);
      // Food log's header row (item 712) minus See all (item 722): [label][pager],
      // on one line even at 320px. No min-height: the pager keeps 44px
      // but takes only the 13px label's height in the row, -(44 - 13) / 2.
      expect(card).toContain('<div class="flex flex-wrap items-center justify-between gap-x-2 px-3.5"><h2 id="reminders"');
      // relative z-10: the first row's stretched link (positioned li) would
      // otherwise paint over the controls' lower half and steal those taps.
      expect(card).toMatch(
        /<div class="relative z-10 -my-\[15\.5px\] ml-auto flex shrink-0 items-center"><div class="-mr-2 flex shrink-0 items-center">(?:(?!<a ).)*<\/div><\/div>/s,
      );
      expect(card).not.toContain("See all");
      expect(card.match(/<li class="relative flex items-center gap-3 py-2\.5 pr-1 pl-3\.5 /g)?.length).toBe(3);
    });

    it("has no big action button: one kebab and one link per row, dividers under the plates like Storage (item 709)", () => {
      const card = remindersCard(render({ storage: [useSoon("a"), useSoon("b")], allergens: [due("peanut")] }))!;
      const rows = card.match(/<li /g)?.length ?? 0;
      expect(rows).toBe(3);
      expect(card.match(/<button /g)?.length).toBe(rows);
      expect(card.match(/<a /g)?.length).toBe(rows);
      expect(card.split(CARD_ROW_DIVIDER).length - 1).toBe(rows);
      expect(card).not.toContain("left-[60px]");
    });

    it("a storage row: plates, name, the Use soon chip and 'N servings left' (wrapping under the chip when narrow, item 783), its own kebab", () => {
      const card = remindersCard(render({ storage: [useSoon("a", { servingsTotal: 4, servingsLeft: 3 })] }))!;
      expect(card).toContain("Food a");
      expect(card).toMatch(
        /<span class="flex flex-wrap items-center gap-x-1\.5 gap-y-\[3px\] text-sm whitespace-nowrap text-\[var\(--color-text-muted\)\]"><span class="[^"]*">(?:(?!<\/span>).)*<\/svg>Use soon<\/span><span>3 servings<!-- --> left<\/span><\/span>/s,
      );
      expect(card).toContain('href="/storage/a"');
      expect(card).toContain('aria-label="Reminders: Food a actions"');
      expect(card).toContain('aria-hidden="true" class="relative block h-[44px] w-[48px] shrink-0"');
      // Item 720: the row title is 17px/700 (A-Home's 800, one step lighter in Jakarta).
      expect(card).toContain('<span class="text-[17px] font-bold text-[var(--color-text)]">Food a</span>');
    });

    it("leaves the servings out when they are not tracked, and says 1 serving in the singular", () => {
      expect(remindersCard(render({ storage: [useSoon("a")] }))!).not.toContain("serving");
      expect(remindersCard(render({ storage: [useSoon("a", { servingsTotal: 2, servingsLeft: 1 })] }))!).toContain(
        "1 serving<!-- --> left",
      );
    });

    it("an allergen row: '<Name> is due for a serve', when it was last served, a Log meal / Open kebab", () => {
      const card = remindersCard(render({ allergens: [due("peanut")] }))!;
      expect(card).toContain('<span class="text-[17px] font-bold text-[var(--color-text)]">Peanut is due for a serve</span>');
      expect(card).toContain(`Last served ${ALLERGEN_MAINTENANCE_DAYS + 2} days ago`);
      expect(card).toContain('href="/babies/baby-1/allergens/peanut"');
      expect(card).toContain('aria-label="Peanut actions"');
      expect(card).toContain("🥜");
    });

    it("lists storage first, then allergens, three a page with ‹ › and no See all (items 712, 722)", () => {
      const html = render({
        storage: [useSoon("a"), useSoon("b"), useSoon("c"), useSoon("d")],
        allergens: [due("peanut")],
      });
      const card = remindersCard(html)!;
      expect((card.match(/<li /g) ?? []).length).toBe(REMINDERS_LIMIT);
      expect(card).not.toContain("Food d");
      expect(card).not.toContain("Peanut");
      expect(card).not.toContain("See all");
      // Storage and Food log's pager: the range (announced, item 775), ‹ dimmed on page one, › live.
      expect(card).toContain(">1–3 of 5<");
      expect(card).toMatch(/<button [^>]*aria-label="Previous reminders" aria-disabled="true">/);
      expect(card).toMatch(/<button [^>]*aria-label="Next reminders">/);
      expect(card).toMatch(/<span aria-live="polite"[^>]*>1–3 of 5</);
      // One slide per page inside the card, no bleed past its edge (item 775).
      expect(card).toContain('<div class="w-full shrink-0 snap-start snap-always"><ul class="flex flex-col">');
      expect(card).toContain('overscroll-x-contain"><div');
    });

    it("has no See all even when only allergens spill, and no pager when everything fits (item 722)", () => {
      const spill = remindersCard(render({ storage: [useSoon("a")], allergens: [due("peanut"), due("egg"), due("milk")] }))!;
      expect(spill.indexOf("Food a")).toBeLessThan(spill.indexOf("Peanut is due"));
      expect(spill).toContain("Egg is due");
      expect(spill).not.toContain("Milk is due");
      expect(spill).not.toContain("See all");
      expect(spill).toContain(">1–3 of 4<");
      const fits = remindersCard(render({ storage: [useSoon("a")], allergens: [due("peanut")] }))!;
      expect(fits).not.toContain("See all");
      expect(fits).not.toContain('aria-label="Previous reminders"');
    });

    it("closes a short last page with a divider under its last row; full and lone pages get none (item 781)", () => {
      const lists = (card: string) => [...card.matchAll(/<ul class="([^"]*)"/g)].map((m) => m[1]!);
      // Same line as the row divider, moved to the last row's bottom edge.
      expect(REMINDERS_END_DIVIDER).toBe(
        CARD_ROW_DIVIDER.replaceAll("not-first:before:", "*:last:after:").replace("top-0", "bottom-0"),
      );
      for (const [extra, closed] of [
        [1, true],
        [2, true],
        [3, false],
      ] as const) {
        const storage = Array.from({ length: REMINDERS_LIMIT + extra }, (_, i) => useSoon(`s${i}`));
        const [first, last, more] = lists(remindersCard(render({ storage, offScreen: true }))!);
        expect(more).toBeUndefined();
        expect(first).toBe("flex flex-col");
        expect(last).toBe(closed ? `flex flex-col ${REMINDERS_END_DIVIDER}` : "flex flex-col");
      }
      // One page of 1-2 rows: the card ends right under them, so no line.
      for (const n of [1, 2]) {
        const storage = Array.from({ length: n }, (_, i) => useSoon(`s${i}`));
        expect(lists(remindersCard(render({ storage, offScreen: true }))!)).toEqual(["flex flex-col"]);
      }
    });

    it("starts every divider under its row's plate, as Storage and Food log do (items 709, 720)", () => {
      const meal = (i: number): MealItem => ({
        id: `meal-${i}`,
        babyId: BABY.id,
        servedAt: new Date(2026, 7, 26 - i, 12, 0).toISOString(),
        reactionNote: null,
        notes: null,
        recipeId: null,
        recipeTitle: null,
        foods: [{ id: `food-${i}`, slug: "pear", name: `Meal food ${i}`, category: "fruit", storageItemId: null }],
      });
      const html = render({
        storage: [useSoon("a"), stored("b"), stored("c")],
        allergens: [due("peanut")],
        meals: [meal(0), meal(1)],
      });
      // The line's inset is the rows' own left padding: both 3.5 (14px).
      const inset = /not-first:before:inset-x-([\d.]+) /.exec(CARD_ROW_DIVIDER)?.[1];
      expect(inset).toBe("3.5");
      const rows = [...html.matchAll(/<li class="([^"]*)"/g)].map((m) => m[1]!).filter((c) => c.includes(CARD_ROW_DIVIDER));
      // Reminders 2, Storage 3, Food log 2.
      expect(rows).toHaveLength(7);
      for (const row of rows) expect(row.split(" ")).toContain(`pl-${inset}`);
      // ...and the plate is the first thing in each row, so the line starts under it.
      const PLATE = '<span aria-hidden="true" class="relative block h-[44px] w-[48px] shrink-0"';
      const firstInRow = [...html.matchAll(/<li class="[^"]*not-first:before:inset-x-3\.5[^"]*">(?:<div[^>]*>)?<a [^>]*>(.{0,80})/g)].map(
        (m) => m[1]!,
      );
      // Reminders 2, Storage 3.
      expect(firstInRow).toHaveLength(5);
      for (const start of firstInRow) expect(start.startsWith(PLATE)).toBe(true);
      // Food log 2 (CD-Food-Log): under the date line, each item line starts
      // with its plate at the row's own padding, where the line starts
      // (ledger 1121/1143: a fixed row's one line, in the button that opens the meal).
      const logLines = html.match(
        /<button type="button" aria-haspopup="dialog" [^>]*><span class="flex h-\[34px\] items-center gap-2"><span aria-hidden="true" class="flex shrink-0 /g,
      );
      expect(logLines).toHaveLength(2);
    });

    it("leaves expired items to Storage", () => {
      expect(remindersCard(render({ storage: [stored("x", { expired: true, useSoon: true, expiresAt: hoursOut(-5) })] }))).toBeNull();
    });

    it("nests no link or button inside a link", () => {
      const html = render({ storage: [useSoon("a")], allergens: [due("peanut")] });
      expect(html).not.toMatch(/<a [^>]*>(?:(?!<\/a>).)*<(?:button|a|input)\b/s);
    });
  });

  describe("reminderRows", () => {
    const now = new Date();
    it("orders use-soon storage before due allergens, skipping fresh items", () => {
      expect(reminderRows([stored("fresh"), useSoon("a")], [due("peanut")], now).map((row) => row.kind)).toEqual(["storage", "allergen"]);
      // Item 712: every row comes back; the card pages them.
      expect(reminderRows([useSoon("a"), useSoon("b"), useSoon("c"), useSoon("d")], [], now)).toHaveLength(4);
    });
  });

  describe("Storage rows (item 662)", () => {
    function storageSection(html: string): string {
      const start = html.indexOf(">Storage</h2>");
      return html.slice(start, html.indexOf("</section>", start));
    }

    it("is one rounded card of divided rows, not a card per item", () => {
      const section = storageSection(render({ storage: [stored("a"), stored("b")] }));
      expect((section.match(/<ul\b/g) ?? []).length).toBe(1);
      expect(section).toMatch(/<ul class="app-card rounded-\[var\(--radius-lg\)\] border /);
      expect((section.match(/not-first:before:h-px/g) ?? []).length).toBe(2);
    });

    it("reads 'Fridge · 3 servings', or the quantity note, or just the place", () => {
      const html = render({
        storage: [
          stored("a", { servingsTotal: 4, servingsLeft: 3 }),
          stored("b", { location: "freezer", quantityNote: "6 cakes" }),
          stored("c", { location: "counter" }),
        ],
      });
      const section = storageSection(html);
      expect(section).toContain("Fridge<!-- --> · 3 servings");
      expect(section).toContain("Freezer<!-- --> · 6 cakes");
      expect(section).toMatch(/>Counter<\/span>/);
    });

    it("shows the days left big, apricot on the last day and ink before it", () => {
      const section = storageSection(
        render({ storage: [stored("one", { expiresAt: hoursOut(20) }), stored("two", { expiresAt: hoursOut(30) })] }),
      );
      expect(section).toMatch(/text-\[22px\] leading-tight font-extrabold tabular-nums text-\[var\(--color-apricot-text\)\]">1<\/span><span class="[^"]*whitespace-nowrap[^"]*">day left</);
      expect(section).toMatch(/text-\[22px\] leading-tight font-extrabold tabular-nums text-\[var\(--color-text\)\]">2<\/span><span class="[^"]*">days left</);
    });

    it("counts best-by days on the calendar: Today, 1 day left in apricot, then Expired (item 684)", () => {
      const ymd = (days: number) => {
        const d = new Date();
        d.setDate(d.getDate() + days);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      };
      const row = (bestBy: string) =>
        storageSection(render({ storage: [stored("x", { bestBy, expiresAt: hoursOut(-200), expired: true })] }));

      const today = row(ymd(0));
      expect(today).toContain('<span class="shrink-0 text-base font-extrabold text-[var(--color-apricot-text)]">Today</span>');
      expect(today).not.toContain(">Expired<");
      expect(today).not.toContain("left<");

      expect(row(ymd(1))).toMatch(/text-\[var\(--color-apricot-text\)\]">1<\/span><span class="[^"]*">day left</);
      expect(row(ymd(2))).toMatch(/text-\[var\(--color-text\)\]">2<\/span><span class="[^"]*">days left</);

      const yesterday = row(ymd(-1));
      expect(yesterday).toContain(">Expired<");
      expect(yesterday).not.toContain("Today");
    });

    it("says Expired, not Today, for a window item whose time ran out before the server flagged it (N24)", () => {
      // daysLeft rounds a window item's count up, so 0 means it has ended.
      const section = storageSection(render({ storage: [stored("x", { expired: false, useSoon: true, expiresAt: hoursOut(-5) })] }));
      expect(section).toContain(">Expired<");
      expect(section).not.toContain("Today");
      expect(section).not.toContain("left<");
    });

    it("still says Expired for an expired item, with no day count", () => {
      const section = storageSection(render({ storage: [stored("x", { expired: true, expiresAt: hoursOut(-5) })] }));
      expect(section).toContain(">Expired<");
      expect(section).not.toContain("left<");
    });

    it("trusts the freshness rule's Expired even while the clock says time is left (server flag)", () => {
      const section = storageSection(render({ storage: [stored("x", { expired: true, expiresAt: hoursOut(30) })] }));
      expect(section).toContain(">Expired<");
      expect(section).not.toContain("left<");
    });

    it("keeps each row's stretched link and kebab", () => {
      const section = storageSection(render({ storage: [stored("a")] }));
      expect(section).toContain('href="/storage/a"');
      expect(section).toContain("after:absolute after:inset-0");
      expect(section).toMatch(/<div class="relative z-10 shrink-0"><div class="relative inline-block "><button[^>]*aria-label="Food a actions"/);
    });
  });

  describe("Allergens card (item 663)", () => {
    const ladder = [
      allergen("peanut", 1),
      allergen("egg", 2),
      allergen("milk", 3),
      allergen("wheat", 2, "started"),
      allergen("soy", 2, "started"),
      { ...allergen("fish", 0, "not_started"), exposures: 0 },
    ];

    it("titles the section 'Allergens' with a Ladder › link to the baby's ladder", () => {
      const html = render({ allergens: ladder });
      expect(html).toMatch(
        /<h2 class="font-h2 text-\[var\(--color-text\)\]">Allergens<\/h2><div class="-my-\[9\.5px\]"><a class="inline-flex min-h-11 [^"]*" href="\/babies\/baby-1\/allergens"[^>]*>Ladder<span aria-hidden="true">\u00a0›<\/span><\/a><\/div>/,
      );
      expect(html).not.toContain("Allergen progress");
      expect(html).not.toContain("🌟");
    });

    it("centers the ESTABLISHED count, with the counts written out beside the ring", () => {
      const html = render({ allergens: ladder });
      expect(html).toContain('<span class="text-xl font-extrabold tabular-nums text-[var(--color-text)]">3<!-- -->/<!-- -->9</span>');
      expect(html).toContain("3<!-- --> established");
      expect(html).toContain("2<!-- --> started · <!-- -->1<!-- --> not started yet");
      expect(html).toContain('aria-label="3 of 9 allergens established, 2 started"');
      // Item 697: the ring's colors are exempt from the 3:1 graphics gate
      // (contrast.test.ts) only because these counts are VISIBLE beside it.
      expect(html).toContain('<div class="flex flex-col gap-1 text-sm"><span class="text-base font-bold text-[var(--color-text)]">3<!-- --> established</span>');
      expect(html).not.toMatch(/sr-only[^>]*>[^<]*<span[^>]*>3<!-- --> established/);
    });

    it("is a link to the ladder (the ladder page shows it plain, ledger 1011)", () => {
      const html = render({ allergens: ladder });
      expect(html).toMatch(/<a class="[^"]*flex items-center gap-4 px-4 py-3\.5" href="\/babies\/baby-1\/allergens"[^>]*><div[^>]*><svg/);
    });

    /** The ring's stroke tokens, clockwise from the top. */
    const strokesOf = (html: string) => [...html.matchAll(/<circle [^>]*stroke="var\(--color-([\w-]+)\)"/g)].map((m) => m[1]);

    it("colors 9 segments: established, then started, then empty", () => {
      const html = render({ allergens: ladder });
      const strokes = strokesOf(html).map((token) => token!.replace(/^ring-/, ""));
      expect(strokes).toEqual([
        "established",
        "established",
        "established",
        "started",
        "started",
        "empty",
        "empty",
        "empty",
        "empty",
      ]);
    });
    describe("due for a serve (item 747)", () => {
      // 9 allergens: 9 established, 2 of them past their maintenance week.
      const allDone = ["peanut", "egg", "milk", "wheat", "soy", "fish", "shellfish", "tree_nut"].map((slug) => allergen(slug, 1));
      const twoDue = [...allDone.slice(0, 7), due("sesame"), due("tree_nut")];
      const dueLine = (n: number) =>
        `<span class="flex items-center gap-1.5 text-[var(--color-text-muted)]"><span aria-hidden="true" class="size-2 shrink-0 rounded-full bg-[var(--color-apricot-graphic)]"></span>${n} due for a serve</span>`;

      it("draws due segments in apricot after the not-due established ones, before started and empty", () => {
        const mixed = [allergen("peanut", 1), due("egg"), allergen("milk", 2), allergen("wheat", 2, "started"), { ...allergen("fish", 0, "not_started"), exposures: 0 }];
        expect(strokesOf(render({ allergens: mixed }))).toEqual([
          "ring-established",
          "ring-established",
          "apricot-graphic",
          "ring-started",
          "ring-empty",
          "ring-empty",
          "ring-empty",
          "ring-empty",
          "ring-empty",
        ]);
        expect(strokesOf(render({ allergens: twoDue }))).toEqual([...Array(7).fill("ring-established"), "apricot-graphic", "apricot-graphic"]);
      });

      it("adds 'N due for a serve' with an apricot dot between the counts, and says it in the ring's label", () => {
        const html = render({ allergens: twoDue });
        expect(html).toContain(
          `<span class="text-base font-bold text-[var(--color-text)]">9<!-- --> established</span>${dueLine(2)}<span class="text-[var(--color-text-muted)]">0<!-- --> started`,
        );
        expect(html).toContain('aria-label="9 of 9 allergens established, 2 due for a serve, 0 started"');
        // The center still reads established/9.
        expect(html).toContain('<span class="text-xl font-extrabold tabular-nums text-[var(--color-text)]">9<!-- -->/<!-- -->9</span>');
        expect(render({ allergens: [due("egg"), allergen("milk", 1)] })).toContain(dueLine(1));
        expect(render({ allergens: [due("egg"), allergen("milk", 1)] })).toContain(
          'aria-label="2 of 9 allergens established, 1 due for a serve, 0 started"',
        );
      });

      it("shows no due line, no apricot and the old label when nothing is due", () => {
        const html = render({ allergens: ladder });
        expect(html).not.toContain("due for a serve");
        expect(html).not.toContain("apricot-graphic");
        expect(html).toContain('aria-label="3 of 9 allergens established, 2 started"');
      });

      it("does not count a row paused for a reaction as due (Reminders' rule)", () => {
        const paused = { ...due("egg"), reactionNotedAt: agoIso(ALLERGEN_MAINTENANCE_DAYS + 2) };
        const html = render({ allergens: [paused, due("milk"), allergen("peanut", 1)] });
        expect(html).toContain(dueLine(1));
        expect(strokesOf(html).slice(0, 3)).toEqual(["ring-established", "ring-established", "apricot-graphic"]);
      });
    });
  });

  it("drops the emoji from the two buttons and keeps sky + mint (item 661)", () => {
    const html = render({});
    expect(html).toMatch(/<a [^>]*href="\/log-meal"[^>]*>Log meal<\/a>/);
    expect(html).toMatch(/<a [^>]*href="\/storage\/add"[^>]*>Add to storage<\/a>/);
    expect(html).not.toContain("🍽️ Log meal");
    expect(html).not.toContain("📦 Add to storage");
    // Sky and mint, 48px and 16px/700 (A-Home's 800, one step lighter in Jakarta).
    const logMeal = /<a [^>]*href="\/log-meal"[^>]*>/.exec(html)?.[0] ?? "";
    const addStorage = /<a [^>]*href="\/storage\/add"[^>]*>/.exec(html)?.[0] ?? "";
    expect(logMeal).toContain("bg-[var(--color-primary)]");
    expect(addStorage).toContain("bg-[var(--color-success)]");
    for (const a of [logMeal, addStorage]) expect(a).toContain("min-h-12 px-4 py-2.5 text-base font-bold");
    // 10px between them, as in A-Home (item 681).
    expect(html).toMatch(/<div class="flex gap-2\.5"><a [^>]*href="\/log-meal"/);
  });
});
