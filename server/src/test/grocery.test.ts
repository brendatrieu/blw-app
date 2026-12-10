// Ledger 1171: GET /api/babies/:babyId/grocery?from — the grocery list for the
// 7 days from the caller's today, end to end through the real plan routes.
// The plan GET's own checks (404 for a baby that is not the caller's, 401
// signed out, 400 for a bad query). The clock is pinned (Date only) to
// 2026-12-06 17:00 UTC, noon in New York, so the one-tap Serve takes Dec 6.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import {
  DEFAULT_DAILY_MEALS,
  groceryListSchema,
  type Baby,
  type CreateStorageItemResponse,
  type GroceryList,
  type PlannedItemInput,
} from "@blw/shared";
import { createTestApp, signUpUser, type TestUser } from "./helpers.js";
import type { Database } from "../db/index.js";
import * as schema from "../db/schema.js";

const NOW = new Date("2026-12-06T17:00:00.000Z");
const TZ = "America/New_York";
const TODAY = "2026-12-06";
const [BREAKFAST, LUNCH, DINNER, SNACK] = DEFAULT_DAILY_MEALS.map((meal) => meal.id) as [string, string, string, string];
const MISSING = "00000000-0000-4000-8000-000000000999";

async function seedFixtures(db: Database) {
  await db
    .insert(schema.storageGuidelines)
    .values({ category: "produce_cooked", fridgeHours: 48, freezerDays: 60, roomTempHours: 2, notes: "Cooked." });
  const food = (slug: string, name: string) => ({
    slug,
    name,
    category: "fruit" as const,
    ironLevel: "low" as const,
    vitaminCLevel: "moderate" as const,
    chokingRisk: "low" as const,
    minAgeMonths: 6,
    prep6m: "strip",
    prep9m: "chop",
    prep12m: "slice",
    storageCategory: "produce_cooked",
  });
  const [banana, cumin, egg, oats, pear] = await db
    .insert(schema.foods)
    .values([food("banana", "Banana"), food("cumin", "Cumin"), food("egg", "Egg"), food("oats", "Oats"), food("pear", "Pear")])
    .returning();
  const recipe = async (slug: string, title: string, ingredients: [string, string][], extras: { name: string; quantityNote: string }[]) => {
    const [row] = await db.insert(schema.recipes).values({ slug, title, minAgeMonths: 6, prepMinutes: 5, extraIngredients: extras }).returning();
    await db.insert(schema.recipeIngredients).values(ingredients.map(([foodId, quantityNote]) => ({ recipeId: row!.id, foodId, quantityNote })));
    return row!;
  };
  const pancakes = await recipe(
    "pancakes",
    "Pancakes",
    [
      [oats!.id, "1/2 cup oats"],
      [banana!.id, "1 ripe banana, mashed"],
      [egg!.id, "1 egg"],
    ],
    [{ name: "cinnamon", quantityNote: "a pinch" }],
  );
  const strips = await recipe(
    "strips",
    "Strips",
    [
      [egg!.id, "1 egg, beaten"],
      [cumin!.id, "a pinch of cumin"],
    ],
    [{ name: "olive oil for the pan", quantityNote: "" }],
  );
  return { banana: banana!, cumin: cumin!, egg: egg!, oats: oats!, pear: pear!, pancakes, strips };
}

describe("grocery list (ledger 1171)", () => {
  let app: FastifyInstance;
  let db: Database;
  let close: () => Promise<void>;
  let fx: Awaited<ReturnType<typeof seedFixtures>>;
  let parent: TestUser;
  let babyId: string;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
    ({ app, db, close } = await createTestApp());
    fx = await seedFixtures(db);
    parent = await signUpUser(app);
    babyId = (await inject("POST", "/api/babies", { name: "Robin", birthDate: "2025-06-15" })).json<Baby>().id;
  });

  afterEach(async () => {
    await close();
    vi.useRealTimers();
  });

  const inject = (method: "GET" | "POST" | "PUT", url: string, payload?: unknown, user: TestUser | null = parent) =>
    app.inject({ method, url, headers: user ? { cookie: user.cookie } : {}, ...(payload === undefined ? {} : { payload: payload as object }) });
  const grocery = (from: string | null = TODAY, baby = babyId, user: TestUser | null = parent) =>
    inject("GET", `/api/babies/${baby}/grocery${from === null ? "" : `?from=${from}`}`, undefined, user);
  async function list(from = TODAY): Promise<GroceryList> {
    const response = await grocery(from);
    expect(response.statusCode, response.body).toBe(200);
    return groceryListSchema.parse(response.json());
  }
  async function plan(date: string, slotId: string, items: PlannedItemInput[]): Promise<void> {
    const response = await inject("PUT", `/api/babies/${babyId}/plan/${date}/meals/${slotId}`, { items });
    expect(response.statusCode, response.body).toBe(200);
  }
  const summary = (body: GroceryList) => ({
    recipes: body.recipes.map((entry) => `${entry.title} x${entry.times}: ${entry.ingredients.map((i) => i.food.name).join(", ")} + ${entry.extras.map((e) => e.name).join(", ")}`),
    foods: body.foods.map((entry) => `${entry.food.name} x${entry.times}`),
  });

  it("is the plan GET's own checks: 404 for a stranger's or unknown baby, 401 signed out, 400 for a missing or bad date", async () => {
    const stranger = await signUpUser(app, "Stranger");
    const asPlan = await inject("GET", `/api/babies/${babyId}/plan?from=${TODAY}&to=${TODAY}&tz=${encodeURIComponent(TZ)}`, undefined, stranger);
    const asGrocery = await grocery(TODAY, babyId, stranger);
    expect([asGrocery.statusCode, asGrocery.json()]).toEqual([asPlan.statusCode, asPlan.json()]);
    expect(asGrocery.statusCode).toBe(404);
    // Ledger 1177g: a stranger's baby with a bad date is still 404 (ownership
    // first, as the plan GET), never a 400 that says the baby exists.
    for (const from of [null, "2026-02-30", "9999-12-31"]) {
      const badPlan = await inject("GET", `/api/babies/${babyId}/plan?${from ? `from=${from}&` : ""}to=${TODAY}&tz=${encodeURIComponent(TZ)}`, undefined, stranger);
      const badGrocery = await grocery(from, babyId, stranger);
      expect([String(from), badGrocery.statusCode, badGrocery.json()]).toEqual([String(from), 404, badPlan.json()]);
    }
    expect((await grocery(TODAY, MISSING)).statusCode).toBe(404);
    expect((await grocery(TODAY, "not-a-uuid")).statusCode).toBe(404);
    expect((await grocery(TODAY, babyId, null)).statusCode).toBe(401);
    // 9999-12-26 on: a real date whose 7th day is not (year 10000), so 400, never a 500.
    for (const from of [null, "", "2026-12-6", "2026-02-30", "today", "9999-12-26", "9999-12-31"]) {
      const response = await grocery(from);
      expect(response.statusCode, String(from)).toBe(400);
      expect(response.json().error).toBe("invalid_request");
    }
    // The stranger's own empty list is theirs alone.
    const theirs = (await inject("POST", "/api/babies", { name: "Wren", birthDate: "2025-06-15" }, stranger)).json<Baby>().id;
    expect((await grocery(TODAY, theirs, stranger)).json()).toEqual({ from: TODAY, to: "2026-12-12", recipes: [], foods: [] });
    expect((await grocery(TODAY, theirs)).statusCode).toBe(404);
    expect(await list("9999-12-25")).toEqual({ from: "9999-12-25", to: "9999-12-31", recipes: [], foods: [] });
  });

  it("an empty plan is an empty list over the 7 days", async () => {
    expect(await list("2026-12-29")).toEqual({ from: "2026-12-29", to: "2027-01-04", recipes: [], foods: [] });
  });

  it("the rules end to end: 7 days, unserved only, leave-outs, storage adds nothing, counts, plan order kept when served", async () => {
    const pear = await inject("POST", "/api/storage", { location: "fridge", foodIds: [fx.pear.id] });
    expect(pear.statusCode, pear.body).toBe(201);
    const container = pear.json<CreateStorageItemResponse>().items[0]!.id;

    await plan("2026-12-05", BREAKFAST, [{ kind: "food", foodId: fx.pear.id }, { kind: "recipe", recipeId: fx.strips.id }]); // yesterday
    await plan(TODAY, BREAKFAST, [{ kind: "recipe", recipeId: fx.pancakes.id }, { kind: "food", foodId: fx.pear.id }]);
    await plan(TODAY, LUNCH, [{ kind: "storage", storageItemId: container, servings: 1 }]);
    await plan("2026-12-07", DINNER, [{ kind: "recipe", recipeId: fx.strips.id, leftOutFoodIds: [fx.cumin.id] }]);
    await plan("2026-12-08", BREAKFAST, [{ kind: "recipe", recipeId: fx.pancakes.id, leftOutFoodIds: [fx.egg.id] }]);
    await plan("2026-12-08", LUNCH, [{ kind: "food", foodId: fx.pear.id }]);
    await plan("2026-12-10", SNACK, [{ kind: "food", foodId: fx.pear.id }]);
    await plan("2026-12-12", SNACK, [{ kind: "food", foodId: fx.pear.id }, { kind: "food", foodId: fx.banana.id }]);
    await plan("2026-12-13", BREAKFAST, [{ kind: "food", foodId: fx.oats.id }]); // the eighth day

    const before = await list();
    expect([before.from, before.to]).toEqual([TODAY, "2026-12-12"]);
    expect(summary(before)).toEqual({
      // Pancakes: egg left out of one use only, so listed. Strips: cumin left out of its only use.
      recipes: ["Pancakes x2: Banana, Egg, Oats + cinnamon", "Strips x1: Egg + olive oil for the pan"],
      foods: ["Pear x4", "Banana x1"],
    });
    // The fields a row needs: icon, name, quantity note (ingredients by food name).
    expect(before.recipes[0]!.id).toBe(fx.pancakes.id);
    expect(before.recipes[0]!.ingredients[0]).toEqual({
      food: { id: fx.banana.id, slug: "banana", name: "Banana", category: "fruit", emoji: null },
      quantityNote: "1 ripe banana, mashed",
    });
    expect(before.recipes[1]!.extras).toEqual([{ name: "olive oil for the pan", quantityNote: "" }]);

    // Serve today's Breakfast for real: Pancakes and Pear keep their place, one use fewer.
    const served = await inject("POST", `/api/babies/${babyId}/plan/${TODAY}/meals/${BREAKFAST}/serve`, { tz: TZ });
    expect(served.statusCode, served.body).toBe(201);
    expect(summary(await list())).toEqual({
      recipes: ["Pancakes x1: Banana, Oats + cinnamon", "Strips x1: Egg + olive oil for the pan"],
      foods: ["Pear x3", "Banana x1"],
    });

    // Tomorrow's 7 days: today drops out, Dec 13's oats come in.
    expect(summary(await list("2026-12-07"))).toEqual({
      recipes: ["Strips x1: Egg + olive oil for the pan", "Pancakes x1: Banana, Oats + cinnamon"],
      foods: ["Pear x3", "Banana x1", "Oats x1"],
    });
  });
});
