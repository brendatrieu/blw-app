// Ledger 1171: the grocery list's rules, pinned one by one.
import { describe, expect, it } from "vitest";
import {
  buildGroceryList,
  groceryDates,
  groceryListSchema,
  groceryQuerySchema,
  type GroceryFood,
  type GroceryRecipeSource,
} from "./grocery.js";
import type { PlanDay, PlannedItem } from "./planning.js";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const food = (n: number, name: string): GroceryFood => ({ id: id(n), slug: name.toLowerCase(), name, category: "fruit", emoji: null });
const BANANA = food(1, "Banana");
const EGG = food(2, "Egg");
const OATS = food(3, "Oats");
const PEAR = food(4, "Pear");
const CUMIN = food(5, "Cumin");
const PANCAKES = id(101);
const STRIPS = id(102);

let itemId = 1000;
const onItsOwn = (f: GroceryFood): PlannedItem => ({ kind: "food", id: id(itemId++), food: { ...f, emoji: undefined } });
const recipe = (recipeId: string, title: string, leftOut: GroceryFood[] = []): PlannedItem => ({
  kind: "recipe",
  id: id(itemId++),
  recipe: { id: recipeId, title },
  leftOut,
});
const storage = (): PlannedItem => ({ kind: "storage", id: id(itemId++), servings: 1, container: {} as never });
const pancakes = (leftOut: GroceryFood[] = []) => recipe(PANCAKES, "Pancakes", leftOut);
const strips = (leftOut: GroceryFood[] = []) => recipe(STRIPS, "Strips", leftOut);

type MealSpec = { items: PlannedItem[]; served?: boolean; position?: number };
const day = (date: string, ...meals: MealSpec[]): PlanDay => ({
  date,
  planned: true,
  meals: meals.map((meal, index) => ({
    slotId: id(500 + index),
    name: `Meal ${index}`,
    time: null,
    position: meal.position ?? index,
    served: meal.served ? { mealId: id(900), servedAt: `${date}T12:00:00.000Z` } : null,
    items: meal.items,
  })),
});

const SOURCES: Record<string, GroceryRecipeSource> = {
  [PANCAKES]: {
    ingredients: [
      { food: BANANA, quantityNote: "1 ripe banana, mashed" },
      { food: EGG, quantityNote: "1 egg" },
      { food: OATS, quantityNote: "1/2 cup" },
    ],
    extras: [{ name: "cinnamon", quantityNote: "a pinch" }],
  },
  [STRIPS]: {
    ingredients: [
      { food: CUMIN, quantityNote: "a pinch" },
      { food: EGG, quantityNote: "1 egg, beaten" },
    ],
    extras: [{ name: "olive oil", quantityNote: "" }],
  },
};
const FROM = "2026-12-06";
const build = (days: PlanDay[], from = FROM) => buildGroceryList(days, from, (recipeId) => SOURCES[recipeId]);
const names = (list: ReturnType<typeof build>) => ({
  recipes: list.recipes.map((entry) => `${entry.title} x${entry.times}: ${entry.ingredients.map((i) => i.food.name).join(", ")} + ${entry.extras.map((e) => e.name).join(", ")}`),
  foods: list.foods.map((entry) => `${entry.food.name} x${entry.times}`),
});

describe("groceryDates", () => {
  it("is from and the 6 days after it, across a month and a year", () => {
    expect(groceryDates("2026-12-06")).toEqual(["2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12"]);
    expect(groceryDates("2026-12-29")).toEqual(["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04"]);
    expect(groceryDates("2026-02-30")).toEqual([]);
  });
});

describe("buildGroceryList (ledger 1171)", () => {
  it("covers only from through from + 6: the day before and the eighth day add nothing", () => {
    const list = build([
      day("2026-12-05", { items: [onItsOwn(PEAR), pancakes()] }),
      day("2026-12-06", { items: [onItsOwn(BANANA)] }),
      day("2026-12-12", { items: [onItsOwn(EGG)] }),
      day("2026-12-13", { items: [onItsOwn(OATS), strips()] }),
    ]);
    expect(names(list)).toEqual({ recipes: [], foods: ["Banana x1", "Egg x1"] });
    expect([list.from, list.to]).toEqual(["2026-12-06", "2026-12-12"]);
  });

  it("a food on its own carries how many times it is planned", () => {
    const list = build([
      day("2026-12-06", { items: [onItsOwn(PEAR)] }, { items: [onItsOwn(BANANA)] }),
      day("2026-12-08", { items: [onItsOwn(PEAR)] }),
      day("2026-12-10", { items: [onItsOwn(PEAR)] }),
    ]);
    expect(names(list).foods).toEqual(["Pear x3", "Banana x1"]);
    expect(list.foods[0]!.food).toEqual(PEAR);
  });

  it("a recipe is its ingredients (with their quantity notes, its own order) and its extras, with its count", () => {
    const list = build([day("2026-12-07", { items: [pancakes()] }), day("2026-12-09", { items: [pancakes()] })]);
    expect(names(list).recipes).toEqual(["Pancakes x2: Banana, Egg, Oats + cinnamon"]);
    expect(list.recipes[0]!.ingredients[0]).toEqual({ food: BANANA, quantityNote: "1 ripe banana, mashed" });
    expect(list.recipes[0]!.extras).toEqual([{ name: "cinnamon", quantityNote: "a pinch" }]);
  });

  it("an ingredient is absent only when EVERY planned use leaves it out; any use that needs it lists it", () => {
    // Strips' only use leaves cumin out: absent. Pancakes: one use leaves egg out, the other needs it.
    const list = build([
      day("2026-12-07", { items: [strips([CUMIN]), pancakes([EGG, OATS])] }),
      day("2026-12-08", { items: [pancakes([OATS])] }),
    ]);
    expect(names(list).recipes).toEqual(["Strips x1: Egg + olive oil", "Pancakes x2: Banana, Egg + cinnamon"]);
  });

  it("a served meal adds nothing; a recipe or food whose every use is served drops off", () => {
    const list = build([
      day("2026-12-06", { items: [pancakes(), onItsOwn(PEAR), onItsOwn(BANANA)], served: true }),
      day("2026-12-07", { items: [pancakes([EGG]), onItsOwn(BANANA)] }),
      day("2026-12-08", { items: [strips()], served: true }),
    ]);
    // The served Pancakes use would have needed Egg; only the open use counts.
    expect(names(list)).toEqual({ recipes: ["Pancakes x1: Banana, Oats + cinnamon"], foods: ["Banana x1"] });
  });

  it("storage items add nothing", () => {
    const list = build([day("2026-12-06", { items: [storage()] }, { items: [storage(), onItsOwn(PEAR)] })]);
    expect(names(list)).toEqual({ recipes: [], foods: ["Pear x1"] });
  });

  it("cards and foods are in plan order (day, meal position, item), and keep their place when a use is served", () => {
    const days = [
      // Meal positions out of array order: position 0 comes first.
      day("2026-12-06", { items: [strips(), onItsOwn(EGG)], position: 1 }, { items: [pancakes(), onItsOwn(PEAR)], position: 0 }),
      day("2026-12-09", { items: [pancakes(), onItsOwn(PEAR), onItsOwn(BANANA)] }),
    ];
    const before = build(days);
    expect(before.recipes.map((entry) => entry.title)).toEqual(["Pancakes", "Strips"]);
    expect(before.foods.map((entry) => entry.food.name)).toEqual(["Pear", "Egg", "Banana"]);
    // Serve the first meal (Pancakes + Pear): both keep their place, counts drop.
    days[0]!.meals[1]!.served = { mealId: id(901), servedAt: "2026-12-06T08:00:00.000Z" };
    const after = build(days);
    expect(names(after)).toEqual({ recipes: ["Pancakes x1: Banana, Egg, Oats + cinnamon", "Strips x1: Cumin, Egg + olive oil"], foods: ["Pear x1", "Egg x1", "Banana x1"] });
  });

  it("days may come in any order", () => {
    const list = build([day("2026-12-09", { items: [strips()] }), day("2026-12-07", { items: [pancakes()] })]);
    expect(list.recipes.map((entry) => entry.title)).toEqual(["Pancakes", "Strips"]);
  });

  it("a recipe it cannot read, or one left with no rows, makes no card", () => {
    const empty = id(103);
    const list = buildGroceryList([day("2026-12-06", { items: [recipe(id(104), "Gone"), recipe(empty, "Nothing")] })], FROM, (recipeId) =>
      recipeId === empty ? { ingredients: [], extras: [] } : undefined,
    );
    expect(list.recipes).toEqual([]);
    // Every ingredient left out and no extras: no card either.
    const outAll = buildGroceryList([day("2026-12-06", { items: [recipe(empty, "Plain", [EGG])] })], FROM, () => ({
      ingredients: [{ food: EGG, quantityNote: "" }],
      extras: [],
    }));
    expect(outAll.recipes).toEqual([]);
  });

  it("the answer passes its own schema; the query takes a real date only", () => {
    const list = build([day("2026-12-07", { items: [pancakes(), onItsOwn(PEAR)] })]);
    expect(groceryListSchema.parse(list)).toEqual(list);
    expect(groceryQuerySchema.safeParse({ from: "2026-12-06" }).success).toBe(true);
    for (const from of [undefined, "", "2026-12-6", "2026-02-30", "tomorrow"]) expect(groceryQuerySchema.safeParse({ from }).success).toBe(false);
    // The 7th day must be a date too: from 9999-12-26 on it would be in year 10000.
    expect(groceryQuerySchema.safeParse({ from: "9999-12-25" }).success).toBe(true);
    for (const from of ["9999-12-26", "9999-12-31"]) expect(groceryQuerySchema.safeParse({ from }).success, from).toBe(false);
  });
});
