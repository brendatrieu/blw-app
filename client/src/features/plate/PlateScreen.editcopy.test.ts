// Ledger 1159b: Edit meal on a stalled connection. PlateScreen is called as a
// plain function with React's useState/useRef as a store (the CLAUDE.md
// hooks-mock idiom); the meal's GET and the device's held copy are stubs the
// tests move, so one "visit" spans several renders.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MealItem } from "@blw/shared";

const h = vi.hoisted(() => ({
  refs: [] as Array<{ current: unknown }>,
  r: 0,
  states: [] as unknown[],
  s: 0,
  meal: { data: undefined as unknown, isError: false, error: undefined as unknown, isFetchedAfterMount: false },
  copy: { cached: undefined as unknown, waited: false },
  refetches: 0,
}));

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useState: (init: unknown) => {
    const i = h.s++;
    if (!(i in h.states)) h.states[i] = typeof init === "function" ? (init as () => unknown)() : init;
    return [
      h.states[i],
      (value: unknown) =>
        (h.states[i] = typeof value === "function" ? (value as (previous: unknown) => unknown)(h.states[i]) : value),
    ];
  },
  useRef: (init: unknown) => {
    const i = h.r++;
    if (!h.refs[i]) h.refs[i] = { current: init };
    return h.refs[i];
  },
}));
vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useSearchParams: () => [new URLSearchParams(`edit=${MEAL_ID}`)],
  useParams: () => ({}),
  useNavigate: () => () => undefined,
}));
vi.mock("../../components/ui/BackButton.js", () => ({ BackButton: () => null, useBackNavigate: () => () => undefined, useBackNavigateTo: () => () => undefined }));
vi.mock("../babies/useActiveBaby.js", () => ({ useActiveBaby: () => ({ activeBaby: { id: "baby-1" }, isLoading: false }) }));
vi.mock("../../lib/online.js", () => ({ useIsOffline: () => false }));
vi.mock("../tracking/hooks.js", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useMeal: () => ({
    ...h.meal,
    refetch: async () => {
      h.refetches++;
      return {};
    },
  }),
  useCachedMeal: () => h.copy,
}));
vi.mock("../catalog/hooks.js", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useFoods: () => ({ data: { foods: [] }, isLoading: false }),
  useRecipe: () => ({ data: undefined, isLoading: false }),
}));
vi.mock("../storage/hooks.js", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useStorageItems: () => ({ data: { items: [] }, isPending: false, isFetching: false }),
}));
vi.mock("../plan/hooks.js", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePlan: () => ({ data: undefined, isError: false }),
}));

import { Skeleton } from "../../components/ui/Skeleton.js";
import { EmptyState } from "../../components/ui/EmptyState.js";
import { ApiError } from "../../lib/api.js";
import { PlateForm, PlateScreen } from "./PlateScreen.js";

const MEAL_ID = "00000000-0000-4000-8000-000000000090";
const food = (n: number, name: string) => ({
  kind: "food" as const,
  id: `00000000-0000-4000-8000-0000000001${String(n).padStart(2, "0")}`,
  food: { id: `00000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`, slug: name.toLowerCase(), name, category: "fruit" as const, emoji: null },
  rating: null,
});
const base: MealItem = {
  id: MEAL_ID,
  babyId: "baby-1",
  servedAt: "2026-11-22T16:05:00.000Z",
  reactionNote: null,
  notes: null,
  recipeId: null,
  recipeTitle: null,
  foods: [],
};
/** What Home's Food log list held when Edit opened. */
const HELD: MealItem = { ...base, notes: "Saved copy", items: [food(1, "Banana"), food(2, "Pear")] };
/** What the GET answers: the meal as edited elsewhere since. */
const FRESH: MealItem = { ...base, notes: "Fresh copy", items: [food(1, "Banana"), food(2, "Pear"), food(3, "Mango")] };

interface El {
  type: unknown;
  key?: string | null;
  props: Record<string, unknown> & { children?: unknown };
}
function findAll(node: unknown, match: (el: El) => boolean, out: El[] = []): El[] {
  if (Array.isArray(node)) {
    for (const child of node) findAll(child, match, out);
    return out;
  }
  if (!node || typeof node !== "object" || !("props" in node)) return out;
  const el = node as El;
  if (match(el)) out.push(el);
  findAll(el.props.children, match, out);
  return out;
}
const render = (): El => {
  h.r = 0;
  h.s = 0;
  return (PlateScreen as unknown as () => El)();
};
const form = (tree: El): El | undefined => findAll(tree, (el) => el.type === PlateForm)[0];
const has = (tree: El, type: unknown) => findAll(tree, (el) => el.type === type).length > 0;
const names = (el: El) => (el.props.initialPlate as Array<{ food: { name: string } }>).map((entry) => entry.food.name);

const stalled = { data: undefined, isError: false, error: undefined, isFetchedAfterMount: false };
const answered = { data: FRESH, isError: false, error: undefined, isFetchedAfterMount: true };

beforeEach(() => {
  h.refs = [];
  h.states = [];
  h.refetches = 0;
  h.meal = { ...stalled };
  h.copy = { cached: HELD, waited: false };
});

describe("Edit meal on a stalled GET (ledger 1159b)", () => {
  it("waits blank (Skeleton) until the wait is over, then opens the copy the device holds", () => {
    const first = render();
    expect(has(first, Skeleton)).toBe(true);
    expect(form(first)).toBeUndefined();
    h.copy = { cached: HELD, waited: true };
    const opened = form(render())!;
    expect(opened.props.meal).toBe(HELD);
    expect(names(opened)).toEqual(["Banana", "Pear"]);
  });

  it("a fresh copy landing before the parent touches the form replaces it (the form remounts on it)", () => {
    h.copy = { cached: HELD, waited: true };
    const held = form(render())!;
    h.meal = { ...answered };
    const fresh = form(render())!;
    expect(fresh.props.meal).toBe(FRESH);
    expect(names(fresh)).toEqual(["Banana", "Pear", "Mango"]);
    expect(fresh.key).not.toBe(held.key);
    // And it stays the fresh one.
    expect(form(render())!.key).toBe(fresh.key);
  });

  it("once the parent has touched the held copy, the fresh copy never replaces it", () => {
    h.copy = { cached: HELD, waited: true };
    const held = form(render())!;
    (held.props.onEdited as () => void)();
    h.meal = { ...answered };
    const after = form(render())!;
    expect(after.key).toBe(held.key);
    expect(after.props.meal).toBe(HELD);
    // Even if the held copy itself goes from the cache meanwhile.
    h.copy = { cached: undefined, waited: true };
    expect(form(render())!.key).toBe(held.key);
  });

  it("a fast fresh copy opens straight away: the held copy is never shown", () => {
    h.meal = { ...answered };
    const opened = form(render())!;
    expect(opened.props.meal).toBe(FRESH);
    h.copy = { cached: HELD, waited: true };
    expect(form(render())!.props.meal).toBe(FRESH);
  });

  it("a 409 reload starts over from the refetched meal, even on a touched held copy", async () => {
    h.copy = { cached: HELD, waited: true };
    const held = form(render())!;
    (held.props.onEdited as () => void)();
    h.meal = { ...answered };
    (held.props.onMealChanged as () => void)();
    await vi.waitFor(() => expect(form(render())!.props.reloaded).toBe(true));
    const reloaded = form(render())!;
    expect(h.refetches).toBe(1);
    expect(reloaded.props.meal).toBe(FRESH);
    expect(reloaded.key).not.toBe(held.key);
  });

  it("no held copy: loading, then 'That meal is gone' on a failure; a 404 is gone even with one", () => {
    h.copy = { cached: undefined, waited: true };
    expect(has(render(), Skeleton)).toBe(true);
    h.meal = { ...stalled, isError: true, error: new ApiError(500, "x"), isFetchedAfterMount: true };
    expect(has(render(), EmptyState)).toBe(true);
    h.states = [];
    h.refs = [];
    h.copy = { cached: HELD, waited: false };
    h.meal = { ...stalled, isError: true, error: new ApiError(404, "x"), isFetchedAfterMount: true };
    const gone = render();
    expect(has(gone, EmptyState)).toBe(true);
    expect(form(gone)).toBeUndefined();
  });
});
