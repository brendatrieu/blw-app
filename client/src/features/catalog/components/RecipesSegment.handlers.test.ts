// Drives RecipesSegment's own sort state without a DOM (item 576) — the
// recipes twin of FoodsPage.handlers.test.ts.
import { describe, expect, it, vi } from "vitest";
import type { RatingSummary, RecipeListItem } from "@blw/shared";

const h = vi.hoisted(() => {
  // key: the history entry the list is on (ledger 1188).
  const store = { states: [] as unknown[], i: 0, key: "recipes-1" };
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
vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useLocation: () => ({ key: h.store.key }),
}));

const recipe = (id: string, title: string) => ({ id, title, ingredientNames: [], allergens: [] }) as unknown as RecipeListItem;
const summary = (average: number, day: number): RatingSummary => ({
  average,
  count: 1,
  latest: average,
  lastRatedAt: `2026-09-${day}T12:00:00.000Z`,
});

vi.mock("../hooks.js", () => ({
  useFoods: () => ({ data: { foods: [] } }),
  // Title order — the server's usual order for recipes.
  useRecipes: () => ({ data: { recipes: [recipe("a", "Apple mash"), recipe("b", "Beef stew"), recipe("c", "Congee")] } }),
}));
vi.mock("../../babies/useActiveBaby.js", () => ({ useActiveBaby: () => ({ activeBaby: { id: "baby-1" } }) }));
vi.mock("../../tracking/hooks.js", () => ({
  useRatings: () => ({ data: { foods: {}, recipes: { b: summary(2, 25), c: summary(4, 5) } } }),
}));
vi.mock("../../../lib/usage/useCatalogFiltered.js", () => ({
  useCatalogFilteredEvent: ({ filters }: { filters: object }) => h.reported.push(filters),
}));

import { EMPTY_RECIPE_FILTERS, RecipeCard, RecipeFilterGroups, RecipesSegment } from "./RecipesSegment.js";
import { SearchInput } from "../../../components/ui/SearchInput.js";
import { Sheet } from "../../../components/ui/Sheet.js";
import { ActiveFilterPill, FilterChip, FunnelButton } from "./filters.js";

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
  return (RecipesSegment as unknown as () => El)();
}
const order = (tree: El) => all(tree, RecipeCard).map((card) => (card.props.recipe as RecipeListItem).title);
const pickSort = (sort: string) =>
  (all(render(), RecipeFilterGroups)[0]!.props.onChange as (next: object) => void)({ ...EMPTY_RECIPE_FILTERS, sort });

describe("RecipesSegment rating sort (item 576)", () => {
  it("reorders the list by the chosen sort, never-rated last in title order, and reports the sort key", () => {
    expect(order(render())).toEqual(["Apple mash", "Beef stew", "Congee"]);

    pickSort("highest");
    expect(order(render())).toEqual(["Congee", "Beef stew", "Apple mash"]);
    expect(h.reported.at(-1)).toMatchObject({ sort: "highest" });

  });
});

// Items 593/596: Allergen is pick-several on Recipes too.
describe("RecipesSegment allergen pills", () => {
  it("shows one pill per picked allergen, badges the count, and a pill removes only its own allergen", () => {
    (all(render(), RecipeFilterGroups)[0]!.props.onChange as (next: object) => void)({
      ...EMPTY_RECIPE_FILTERS,
      allergen: ["egg", "peanut"],
    });
    const tree = render();
    const pills = all(tree, ActiveFilterPill);
    expect(pills.map((pill) => pill.props.label)).toEqual(["Egg", "Peanut"]);
    expect(all(tree, FunnelButton)[0]!.props.activeCount).toBe(2);
    expect(new Set(pills.map((pill) => (pill as { key?: unknown }).key)).size).toBe(2);
    expect(h.reported.at(-1)).toMatchObject({ allergen: ["egg", "peanut"] });

    (pills[0]!.props.onRemove as () => void)();
    expect(all(render(), ActiveFilterPill).map((pill) => pill.props.label)).toEqual(["Peanut"]);
    expect(h.reported.at(-1)).toMatchObject({ allergen: ["peanut"] });
  });
});

// Item 593: tapping a second Allergen chip adds to the pick, not replaces it.
describe("RecipeFilterGroups allergen chips", () => {
  it("keeps both tapped allergens, in chip order, and a second tap removes one", () => {
    let filters = { ...EMPTY_RECIPE_FILTERS };
    const tap = (label: string) => {
      const tree = (RecipeFilterGroups as unknown as (props: object) => El)({
        ...filters,
        onChange: (next: typeof filters) => (filters = next),
      });
      (all(tree, FilterChip).find((chip) => chip.props.label === label)!.props.onClick as () => void)();
    };
    tap("Egg");
    tap("Peanut");
    expect(filters.allergen).toEqual(["egg", "peanut"]);
    tap("Egg");
    expect(filters.allergen).toEqual(["peanut"]);
  });
});

// Ledger 999: the search field's × empties the query this page owns.
describe("RecipesSegment Clear search x", () => {
  it("onClear empties the typed query", () => {
    (all(render(), SearchInput)[0]!.props.onChange as (e: unknown) => void)({ target: { value: "ap" } });
    expect(all(render(), SearchInput)[0]!.props.value).toBe("ap");
    (all(render(), SearchInput)[0]!.props.onClear as () => void)();
    expect(all(render(), SearchInput)[0]!.props.value).toBe("");
  });
});

describe("RecipesSegment keeps its filters and search with the history entry (ledger 1188)", () => {
  /** A route change to `key`: the list mounts afresh (new state slots). */
  const open = (key: string) => {
    Object.assign(h.store, { states: [], key });
    h.reported.length = 0;
    return render();
  };
  const PICKED = { ...EMPTY_RECIPE_FILTERS, ironFocus: true, sort: "highest" };
  const extra = (tree: El) => {
    const { onChange: _, ...filters } = all(tree, RecipeFilterGroups)[0]!.props;
    return filters;
  };
  const pressed = (tree: El) => all(tree, FilterChip).filter((chip) => chip.props.active).map((chip) => chip.props.label);

  it("Back shows them again from the first render, with the sheet closed; a new entry opens clean", () => {
    const tree = open("recipes-a");
    (all(tree, SearchInput)[0]!.props.onChange as (e: unknown) => void)({ target: { value: "stew" } });
    (all(tree, FilterChip).find((chip) => chip.props.label === "Custom")!.props.onClick as () => void)();
    (all(tree, FunnelButton)[0]!.props.onClick as () => void)();
    (all(tree, RecipeFilterGroups)[0]!.props.onChange as (next: object) => void)(PICKED);
    expect(all(render(), Sheet)[0]!.props.open).toBe(true);

    const fresh = open("recipes-b");
    expect(all(fresh, SearchInput)[0]!.props.value).toBe("");
    expect(pressed(fresh)).toEqual(["All"]);
    expect(extra(fresh)).toEqual(EMPTY_RECIPE_FILTERS);

    const back = open("recipes-a");
    expect(all(back, SearchInput)[0]!.props.value).toBe("stew");
    expect(pressed(back)).toEqual(["Custom"]);
    expect(extra(back)).toEqual(PICKED);
    expect(all(back, Sheet)[0]!.props.open).toBe(false);
    // catalog_filtered's starting point is what came back: nothing to report.
    expect(h.reported).toHaveLength(1);
    expect(h.reported[0]).toMatchObject({ q: "stew", scope: "custom", ironFocus: true, sort: "highest" });
  });
});
