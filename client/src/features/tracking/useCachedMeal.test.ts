// Ledger 1159b: the copy of a meal the device already holds, and Edit's ~2 s
// wait for its own GET. A real QueryClient holds the caches; React's
// useState/useEffect are a store (the CLAUDE.md hooks-mock idiom).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";

const h = vi.hoisted(() => ({
  states: [] as unknown[],
  s: 0,
  effects: [] as Array<{ run: () => void | (() => void); deps: unknown[] }>,
  client: undefined as unknown,
}));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useState: (init: unknown) => {
    const i = h.s++;
    if (!(i in h.states)) h.states[i] = init;
    return [h.states[i], (value: unknown) => (h.states[i] = value)];
  },
  useEffect: (run: () => void | (() => void), deps: unknown[]) => h.effects.push({ run, deps }),
}));
vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useQueryClient: () => h.client,
}));

const { cachedMeal, useCachedMeal, trackingKeys } = await import("./hooks.js");
const { EDIT_FRESH_WAIT_MS } = await import("../plate/plate.js");

const meal = (id: string, notes: string) => ({ id, notes });
let client: QueryClient;
beforeEach(() => {
  client = new QueryClient();
  h.client = client;
  h.states = [];
  h.effects = [];
  vi.useFakeTimers();
});
afterEach(() => {
  client.clear();
  vi.useRealTimers();
});

describe("cachedMeal", () => {
  it("finds the meal's row in any cached meals list (Home's Food log, See all)", () => {
    client.setQueryData([...trackingKeys.meals("b1"), { limit: 100 }], { items: [meal("m2", "other"), meal("m1", "home row")] });
    expect(cachedMeal(client, "m1")).toEqual(meal("m1", "home row"));
    expect(cachedMeal(client, "m9")).toBeUndefined();
  });

  it("prefers the meal's own entry (an allergen page's copy) over a list row", () => {
    client.setQueryData([...trackingKeys.meals("b1"), { limit: 100 }], { items: [meal("m1", "list row")] });
    client.setQueryData(trackingKeys.meal("m1"), meal("m1", "own entry"));
    expect(cachedMeal(client, "m1")).toEqual(meal("m1", "own entry"));
  });

  it("holds nothing with empty caches", () => {
    expect(cachedMeal(client, "m1")).toBeUndefined();
  });
});

describe("useCachedMeal", () => {
  const call = (id: string | undefined) => {
    h.s = 0;
    return useCachedMeal(id);
  };

  it("says waited only once EDIT_FRESH_WAIT_MS has passed for this meal", () => {
    client.setQueryData([...trackingKeys.meals("b1"), { limit: 100 }], { items: [meal("m1", "home row")] });
    expect(call("m1")).toEqual({ cached: meal("m1", "home row"), waited: false });
    const effect = h.effects.at(-1)!;
    expect(effect.deps).toEqual(["m1"]);
    effect.run();
    vi.advanceTimersByTime(EDIT_FRESH_WAIT_MS - 1);
    expect(call("m1").waited).toBe(false);
    vi.advanceTimersByTime(1);
    expect(call("m1").waited).toBe(true);
    // Another meal's Edit starts its own wait.
    expect(call("m2")).toEqual({ cached: undefined, waited: false });
  });

  it("cancels the wait when the page leaves the meal", () => {
    call("m1");
    const cleanup = h.effects.at(-1)!.run() as () => void;
    cleanup();
    vi.advanceTimersByTime(EDIT_FRESH_WAIT_MS * 2);
    expect(call("m1").waited).toBe(false);
  });

  it("does nothing without a meal", () => {
    expect(call(undefined)).toEqual({ cached: undefined, waited: false });
    expect(h.effects.at(-1)!.run()).toBeUndefined();
    vi.advanceTimersByTime(EDIT_FRESH_WAIT_MS);
    expect(vi.getTimerCount()).toBe(0);
  });
});
