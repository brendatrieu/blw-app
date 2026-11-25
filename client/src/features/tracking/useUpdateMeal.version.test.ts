import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MutationObserver, QueryClient, type MutationObserverOptions } from "@tanstack/react-query";

// Ledger 1160d: Edit's Save names the meal version its copy was made from
// (`If-Match`), so the server refuses a save from an older copy with the
// 409 `meal_changed`. One meal's saves still go one at a time, in tap order
// (1159g), so of two Saves made from one copy the earlier lands and the
// later, still on screen, is the one refused.
const h = vi.hoisted(() => ({
  client: undefined as unknown,
  patches: [] as { args: unknown[]; resolve: (meal: unknown) => void; reject: (error: unknown) => void }[],
}));
vi.mock("./api.js", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  updateMeal: (...args: unknown[]) => new Promise((resolve, reject) => h.patches.push({ args, resolve, reject })),
}));
vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useMutation: (options: unknown) => options,
  useQueryClient: () => h.client,
}));

const { useUpdateMeal } = await import("./hooks.js");
const realApi = await vi.importActual<typeof import("./api.js")>("./api.js");
const { ApiError } = await import("../../lib/api.js");

const INPUT = { reactionNote: "hives" };
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const hook = (mealId?: string) => useUpdateMeal("baby-1", mealId) as unknown as MutationObserverOptions<unknown, Error, unknown>;
let client: QueryClient;

beforeEach(() => {
  client = new QueryClient();
  h.client = client;
  h.patches.length = 0;
});
afterEach(() => vi.unstubAllGlobals());

describe("useUpdateMeal and the meal version (ledger 1160d)", () => {
  it("sends the version the Save names, and none without one (a star tap)", async () => {
    const save = hook("meal-1").mutationFn!;
    void save({ id: "meal-1", input: INPUT, version: 3 }, undefined as never);
    void save({ id: "meal-1", input: INPUT }, undefined as never);
    expect(h.patches.map((patch) => patch.args)).toEqual([
      ["meal-1", INPUT, 3],
      ["meal-1", INPUT, undefined],
    ]);
  });

  it("a second Save of the meal goes only once the first has settled, in tap order (V-1159g F1)", async () => {
    const first = new MutationObserver(client, hook("meal-1")).mutate({ id: "meal-1", input: INPUT, version: 1 });
    const second = new MutationObserver(client, hook("meal-1")).mutate({ id: "meal-1", input: { notes: "second visit" }, version: 1 });
    await flush();
    expect(h.patches.map((patch) => patch.args[1])).toEqual([INPUT]);
    h.patches[0]!.resolve({ id: "meal-1", version: 2 });
    await first;
    await flush();
    // Then the second, still naming version 1: the server's 409 is its answer.
    expect(h.patches.map((patch) => patch.args)).toEqual([
      ["meal-1", INPUT, 1],
      ["meal-1", { notes: "second visit" }, 1],
    ]);
    h.patches[1]!.reject(Object.assign(new Error("meal_changed"), { status: 409 }));
    await expect(second).rejects.toMatchObject({ status: 409 });
  });

  it("another meal's save never waits behind it", async () => {
    void new MutationObserver(client, hook("meal-1")).mutate({ id: "meal-1", input: INPUT, version: 1 });
    void new MutationObserver(client, hook("meal-2")).mutate({ id: "meal-2", input: INPUT, version: 4 });
    await flush();
    expect(h.patches.map((patch) => patch.args[0])).toEqual(["meal-1", "meal-2"]);
  });
});

describe("a save refused as meal_changed (ledger 1160d)", () => {
  const M = "00000000-0000-4000-8000-000000000001";
  const OLD = { id: M, notes: "Saved copy", version: 1 };
  const NOW = { id: M, babyId: "00000000-0000-4000-8000-000000000002", servedAt: "2026-11-24T10:00:00.000Z", reactionNote: null, notes: "Fresh copy", recipeId: null, recipeTitle: null, foods: [], version: 2 };
  const OTHER = { id: "meal-2", notes: "other", version: 5 };

  it("puts the meal the refusal carries into the meal's cache and every list row of it", () => {
    client.setQueryData(["meal", M], OLD);
    client.setQueryData(["meals", "baby-1"], { items: [OLD, OTHER] });
    client.setQueryData(["meals", "baby-1", { limit: 5 }], { items: [OLD] });
    (hook(M).onError as (error: unknown) => void)(new ApiError(409, "meal_changed", { error: "meal_changed", message: "x", meal: NOW }));
    expect(client.getQueryData(["meal", M])).toEqual(NOW);
    expect(client.getQueryData(["meals", "baby-1"])).toEqual({ items: [NOW, OTHER] });
    expect(client.getQueryData(["meals", "baby-1", { limit: 5 }])).toEqual({ items: [NOW] });
  });

  // V-1160d c3 (mutant C5): without the list rows, a stalled Edit's saved
  // copy is the pre-save row, and its next Save is a false 409.
  it("a save's own answer goes into the meal's cache and every list row of it", () => {
    client.setQueryData(["meal", M], OLD);
    client.setQueryData(["meals", "baby-1"], { items: [OLD, OTHER] });
    client.setQueryData(["meals", "baby-1", { limit: 5 }], { items: [OLD] });
    (hook(M).onSuccess as (meal: unknown) => void)(NOW);
    expect(client.getQueryData(["meal", M])).toEqual(NOW);
    expect(client.getQueryData(["meals", "baby-1"])).toEqual({ items: [NOW, OTHER] });
    expect(client.getQueryData(["meals", "baby-1", { limit: 5 }])).toEqual({ items: [NOW] });
  });

  // V-1160d close (mutant M8): a list still loading (or failed) has no data
  // yet. Reading it would throw, and a landed Save would read as failed.
  it("a list with no data yet is skipped, and the save's answer and a refusal still reach the others", () => {
    client.getQueryCache().build(client, { queryKey: ["meals", "baby-1", { limit: 100 }] });
    client.setQueryData(["meals", "baby-1"], { items: [OLD, OTHER] });
    const onSuccess = hook(M).onSuccess as (meal: unknown) => void;
    expect(() => onSuccess(NOW)).not.toThrow();
    expect(client.getQueryData(["meals", "baby-1"])).toEqual({ items: [NOW, OTHER] });
    expect(client.getQueryData(["meals", "baby-1", { limit: 100 }])).toBeUndefined();
    client.setQueryData(["meals", "baby-1"], { items: [OLD, OTHER] });
    const onError = hook(M).onError as (error: unknown) => void;
    expect(() => onError(new ApiError(409, "meal_changed", { error: "meal_changed", message: "x", meal: NOW }))).not.toThrow();
    expect(client.getQueryData(["meals", "baby-1"])).toEqual({ items: [NOW, OTHER] });
  });

  it("an older server's refusal (no meal), or another failure, changes no cache", () => {
    client.setQueryData(["meal", M], OLD);
    const onError = hook(M).onError as (error: unknown) => void;
    onError(new ApiError(409, "meal_changed", { error: "meal_changed", message: "x" }));
    onError(new ApiError(500, "boom", { error: "boom", meal: NOW }));
    expect(client.getQueryData(["meal", M])).toBe(OLD);
  });
});

describe("updateMeal's If-Match (ledger 1160d)", () => {
  const sent = () => {
    const fetch = vi.fn(async (_path: string, _init: RequestInit) => new Response(JSON.stringify({ id: "meal-1" }), { status: 200 }));
    vi.stubGlobal("fetch", fetch);
    return fetch;
  };

  it("names the version as one strong entity tag", async () => {
    const fetch = sent();
    await realApi.updateMeal("meal-1", INPUT, 7);
    const [path, init] = fetch.mock.calls[0]!;
    expect(path).toBe("/api/meals/meal-1");
    expect(init.method).toBe("PATCH");
    expect(init.headers).toMatchObject({ "If-Match": '"7"', "Content-Type": "application/json" });
    expect(JSON.parse(init.body as string)).toEqual(INPUT);
  });

  it("sends no If-Match without a version, so the edit lands as before", async () => {
    const fetch = sent();
    await realApi.updateMeal("meal-1", INPUT);
    expect(Object.keys(fetch.mock.calls[0]![1].headers as object)).not.toContain("If-Match");
  });
});
