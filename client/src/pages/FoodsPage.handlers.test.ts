// Drives FoodsPage's own sort state without a DOM (item 576): the Filters
// sheet's `onChange` is called by hand, and the grid's tile order and the
// analytics payload are read off the re-rendered tree. Idiom from
// FoodDetailPage.handlers.test.ts (a tiny `useState` store).
import { describe, expect, it, vi } from "vitest";
import type { FoodListItem, RatingSummary } from "@blw/shared";

const h = vi.hoisted(() => {
  // key/search: the history entry the page is on (ledger 1188).
  const store = { states: [] as unknown[], i: 0, key: "foods-1", search: "" };
  const reported: object[] = [];
  return {
    store,
    reported,
    useState: (init: unknown) => {
      const i = store.i++;
      if (!(i in store.states)) store.states[i] = typeof init === "function" ? (init as () => unknown)() : init;
      const set = (value: unknown) => {
        store.states[i] = typeof value === "function" ? (value as (previous: unknown) => unknown)(store.states[i]) : value;
      };
      return [store.states[i], set];
    },
  };
});

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, useState: h.useState, useMemo: (factory: () => unknown) => factory(), useEffect: (effect: () => void) => effect() };
});

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, useSearchParams: () => [new URLSearchParams(h.store.search)], useLocation: () => ({ key: h.store.key }) };
});

const food = (id: string, name: string) => ({ id, slug: name.toLowerCase(), name, category: "fruit" }) as FoodListItem;
const summary = (average: number, day: number): RatingSummary => ({
  average,
  count: 1,
  latest: average,
  lastRatedAt: `2026-09-${day}T12:00:00.000Z`,
});

vi.mock("../features/catalog/hooks.js", () => ({
  // The server's usual order.
  useFoods: () => ({ data: { foods: [food("a", "Apple"), food("b", "Beef"), food("c", "Carrot"), food("d", "Date")] } }),
}));
vi.mock("../features/babies/useActiveBaby.js", () => ({ useActiveBaby: () => ({ activeBaby: { id: "baby-1" } }) }));
vi.mock("../features/tracking/hooks.js", () => ({
  useRatings: () => ({ data: { foods: { b: summary(3, 20), d: summary(5, 10) }, recipes: {} } }),
}));
vi.mock("../lib/usage/useCatalogFiltered.js", () => ({
  useCatalogFilteredEvent: ({ filters }: { filters: object }) => h.reported.push(filters),
}));

import { EMPTY_EXTRA_FILTERS, FoodFilterGroups, FoodsPage } from "./FoodsPage.js";
import { SearchInput } from "../components/ui/SearchInput.js";
import { Sheet } from "../components/ui/Sheet.js";
import { FoodTile } from "../features/catalog/components/FoodTile.js";
import { ActiveFilterPill, FilterChip, FunnelButton } from "../features/catalog/components/filters.js";

interface El {
  type: unknown;
  props: Record<string, unknown> & { children?: unknown };
}
function all(node: unknown, type: unknown, out: El[] = []): El[] {
  if (Array.isArray(node)) node.forEach((child) => all(child, type, out));
  else if (node && typeof node === "object" && "props" in node) {
    const el = node as El;
    if (el.type === type) out.push(el);
    all(el.props.children, type, out);
  }
  return out;
}
function render(): El {
  h.store.i = 0;
  return (FoodsPage as unknown as () => El)();
}
const order = (tree: El) => all(tree, FoodTile).map((tile) => (tile.props.food as FoodListItem).name);
const pickSort = (sort: string) =>
  (all(render(), FoodFilterGroups)[0]!.props.onChange as (next: object) => void)({ ...EMPTY_EXTRA_FILTERS, sort });

describe("FoodsPage rating sort (item 576)", () => {
  it("reorders the grid by the chosen sort, never-rated last in the usual order, and reports the sort key", () => {
    expect(order(render())).toEqual(["Apple", "Beef", "Carrot", "Date"]);

    pickSort("highest");
    expect(order(render())).toEqual(["Date", "Beef", "Apple", "Carrot"]);
    expect(h.reported.at(-1)).toMatchObject({ sort: "highest" });

  });
});

// Item 592: the category row and the sheet's level/allergen groups are
// pick-several; the category row shows its picks in place, never as pills.
describe("FoodsPage multi-select filters", () => {
  const categoryChip = (tree: El, label: string) =>
    all(tree, FilterChip).find((chip) => chip.props.label === label)!;
  const applySheet = (patch: object) =>
    (all(render(), FoodFilterGroups)[0]!.props.onChange as (next: object) => void)({ ...EMPTY_EXTRA_FILTERS, ...patch });

  it("keeps two category picks pressed in the row, requests both, and adds no pills", () => {
    applySheet({}); // The state store outlives each test; start from no funnel filters.
    (categoryChip(render(), "Protein").props.onClick as () => void)();
    (categoryChip(render(), "Veggies").props.onClick as () => void)();
    const tree = render();
    expect(categoryChip(tree, "Protein").props.active).toBe(true);
    expect(categoryChip(tree, "Veggies").props.active).toBe(true);
    expect(categoryChip(tree, "Fruit").props.active).toBe(false);
    expect(h.reported.at(-1)).toMatchObject({ category: ["protein", "veg"] });
    expect(all(tree, ActiveFilterPill)).toEqual([]);
    expect(all(tree, FunnelButton)[0]!.props.activeCount).toBe(0);

    // A second tap drops only that category.
    (categoryChip(tree, "Protein").props.onClick as () => void)();
    render();
    expect(h.reported.at(-1)).toMatchObject({ category: ["veg"] });
    (categoryChip(render(), "Veggies").props.onClick as () => void)();
  });

  it("shows one pill per picked value, badges the count, and a pill removes only its own value", () => {
    applySheet({ vitaminCLevel: ["high", "moderate"], maxAgeMonths: 9 });
    const tree = render();
    const pills = all(tree, ActiveFilterPill);
    expect(pills.map((pill) => pill.props.label)).toEqual(["High vitamin C", "Moderate vitamin C", "9m+"]);
    expect(all(tree, FunnelButton)[0]!.props.activeCount).toBe(3);
    // Two pills from one group need distinct React keys.
    expect(new Set(pills.map((pill) => (pill as { key?: unknown }).key)).size).toBe(3);

    (pills[0]!.props.onRemove as () => void)();
    const after = render();
    expect(all(after, ActiveFilterPill).map((pill) => pill.props.label)).toEqual(["Moderate vitamin C", "9m+"]);
    expect(h.reported.at(-1)).toMatchObject({ vitaminCLevel: ["moderate"], maxAgeMonths: 9 });
    applySheet({});
  });
});

// Ledger 999: the search field's × empties the query this page owns.
describe("FoodsPage Clear search x", () => {
  it("onClear empties the typed query", () => {
    (all(render(), SearchInput)[0]!.props.onChange as (e: unknown) => void)({ target: { value: "ap" } });
    expect(all(render(), SearchInput)[0]!.props.value).toBe("ap");
    (all(render(), SearchInput)[0]!.props.onClear as () => void)();
    expect(all(render(), SearchInput)[0]!.props.value).toBe("");
  });
});

// Ledger 1188: Back lands where the list was left (1181), so the list has to
// be the one that was left: filters and search come back with the entry.
describe("FoodsPage keeps its filters and search with the history entry (ledger 1188)", () => {
  /** A route change to `key`: the page mounts afresh (new state slots). */
  const open = (key: string, search = "") => {
    Object.assign(h.store, { states: [], key, search });
    h.reported.length = 0;
    return render();
  };
  const PICKED = {
    allergen: ["egg"],
    ironLevel: ["high"],
    vitaminCLevel: ["moderate"],
    fiberLevel: ["low"],
    maxAgeMonths: 9,
    deleted: true,
    sort: "highest",
  };
  const extra = (tree: El) => {
    const { onChange: _, ...filters } = all(tree, FoodFilterGroups)[0]!.props;
    return filters;
  };

  it("Back shows every filter, the sort and the search again, from the first render, with the sheet closed", () => {
    const tree = open("foods-a");
    (all(tree, SearchInput)[0]!.props.onChange as (e: unknown) => void)({ target: { value: "ap" } });
    (all(tree, FilterChip).find((chip) => chip.props.label === "Fruit")!.props.onClick as () => void)();
    (all(tree, FunnelButton)[0]!.props.onClick as () => void)();
    (all(tree, FoodFilterGroups)[0]!.props.onChange as (next: object) => void)(PICKED);
    expect(all(render(), Sheet)[0]!.props.open).toBe(true);

    const back = open("foods-a");
    expect(all(back, SearchInput)[0]!.props.value).toBe("ap");
    expect(all(back, FilterChip).find((chip) => chip.props.label === "Fruit")!.props.active).toBe(true);
    expect(extra(back)).toEqual(PICKED);
    expect(all(back, Sheet)[0]!.props.open).toBe(false);
    // The first render is what catalog_filtered takes as its starting point: nothing to report.
    expect(h.reported).toEqual([{ q: "ap", category: ["fruit"], ...PICKED }]);
  });

  it("a tab tap or a link is a new entry and opens clean", () => {
    const tree = open("foods-new");
    expect(all(tree, SearchInput)[0]!.props.value).toBe("");
    expect(all(tree, FilterChip).filter((chip) => chip.props.active)).toEqual([]);
    expect(extra(tree)).toEqual(EMPTY_EXTRA_FILTERS);
  });

  it("a link's preset applies on a new entry; Back shows what the parent left there, cleared filters too", () => {
    expect(extra(open("foods-preset", "fiberLevel=high"))).toEqual({ ...EMPTY_EXTRA_FILTERS, fiberLevel: ["high"] });
    (all(render(), FoodFilterGroups)[0]!.props.onChange as (next: object) => void)(EMPTY_EXTRA_FILTERS);
    render();
    expect(extra(open("foods-preset", "fiberLevel=high"))).toEqual(EMPTY_EXTRA_FILTERS);
    expect(extra(open("foods-preset-2", "fiberLevel=high")).fiberLevel).toEqual(["high"]);
  });
});
