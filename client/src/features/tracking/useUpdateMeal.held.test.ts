import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryObserver, type QueryObserverOptions } from "@tanstack/react-query";

// Ledger 1159g (refix 1, V-1159g F1): Edit's Save on a held copy (built while
// the meal's GET stalled) PATCHes only once a GET has answered with that same
// meal. That wait lives in the mutation, not the form, so it outlives the
// page: a parent who taps Save, then Back, still has their edit saved.
const h = vi.hoisted(() => ({
  client: undefined as unknown,
  gets: [] as { resolve: (meal: unknown) => void; reject: (error: unknown) => void }[],
  patches: [] as unknown[][],
}));
vi.mock("./api.js", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  fetchMeal: () => new Promise((resolve, reject) => h.gets.push({ resolve, reject })),
  updateMeal: async (...args: unknown[]) => {
    h.patches.push(args);
    return { id: args[0] };
  },
}));
vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useQuery: (options: unknown) => options,
  useMutation: (options: unknown) => options,
  useQueryClient: () => h.client,
}));

const { useMeal, useUpdateMeal, trackingKeys } = await import("./hooks.js");
const { ApiError } = await import("../../lib/api.js");

type Save = (variables: { id: string; input: unknown; held?: { meal: unknown; latest: () => unknown } }) => Promise<unknown>;
const HELD_MEAL = { id: "meal-1", notes: "Saved copy", items: [{ id: "i-1" }] };
const INPUT = { reactionNote: "hives" };
// The form as it is when the PATCH goes: a note typed while the Save waited.
const LATEST = { reactionNote: "hives", notes: "typed while it waited" };
const HELD = { meal: HELD_MEAL, latest: () => LATEST };
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
let client: QueryClient;
let save: Save;

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  h.client = client;
  h.gets.length = 0;
  h.patches.length = 0;
  save = (useUpdateMeal("baby-1") as unknown as { mutationFn: Save }).mutationFn;
});

describe("useUpdateMeal with a held copy (ledger 1159g)", () => {
  it("joins the page's GET that is out, and PATCHes once it answers the same meal, even after the page has gone", async () => {
    const page = new QueryObserver(client, useMeal("meal-1") as unknown as QueryObserverOptions);
    const leave = page.subscribe(() => {});
    expect(h.gets).toHaveLength(1);
    const saving = save({ id: "meal-1", input: INPUT, held: HELD });
    await flush();
    expect(h.gets).toHaveLength(1); // the same request, not a second one
    expect(h.patches).toEqual([]);
    leave(); // the parent taps Back
    await flush();
    h.gets[0]!.resolve(structuredClone(HELD_MEAL));
    await saving;
    expect(h.patches).toEqual([["meal-1", LATEST]]);
  });

  it("with no GET out (it failed earlier), asks again first", async () => {
    const saving = save({ id: "meal-1", input: INPUT, held: HELD });
    await flush();
    expect(h.gets).toHaveLength(1);
    expect(h.patches).toEqual([]);
    h.gets[0]!.resolve(structuredClone(HELD_MEAL));
    await saving;
    expect(h.patches).toHaveLength(1);
  });

  it("a meal changed elsewhere is the server's own 409 meal_changed: nothing sent, the newer copy in hand", async () => {
    const saving = save({ id: "meal-1", input: INPUT, held: HELD });
    await flush();
    const newer = { ...HELD_MEAL, notes: "Fresh copy" };
    h.gets[0]!.resolve(newer);
    // What PlateScreen's isMealChanged reads, so the page reloads the meal with its notice.
    await expect(saving).rejects.toMatchObject({ status: 409, body: { error: "meal_changed" } });
    expect(h.patches).toEqual([]);
    expect(client.getQueryData(trackingKeys.meal("meal-1"))).toEqual(newer);
  });

  it("a GET that fails sends nothing, and its answer is the page's (a 404: 'That meal is gone')", async () => {
    const saving = save({ id: "meal-1", input: INPUT, held: HELD });
    await flush();
    h.gets[0]!.reject(new ApiError(404, "not_found"));
    await expect(saving).rejects.toMatchObject({ status: 404 });
    expect(h.patches).toEqual([]);
    expect(client.getQueryState(trackingKeys.meal("meal-1"))?.error).toMatchObject({ status: 404 });
  });

  it("no held copy: a plain PATCH, no GET", async () => {
    await save({ id: "meal-1", input: INPUT });
    expect(h.gets).toEqual([]);
    expect(h.patches).toEqual([["meal-1", INPUT]]);
  });
});
