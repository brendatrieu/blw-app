import { z } from "zod";
import { parseCalendarDate } from "./babies.js";
import { extraIngredientSchema, foodCategorySchema, type ExtraIngredient } from "./catalog.js";
import { planDateSchema, type PlanDay } from "./planning.js";

/**
 * Ledger 1171: the grocery list, built from a baby's plan. Every planned meal
 * that is NOT served, from `from` (the caller's today) through the 6 days
 * after it. A planned food is a row "On their own" with how many times it is
 * planned; a planned recipe is a card of its ingredients (minus the ones
 * EVERY planned use leaves out) and its extras; a container from Storage is
 * already made, so it adds nothing. Quantities are the recipe's own free
 * text: nothing is ever added up, a repeat only says how many times.
 */

/** The list covers `from` and the days after it, this many in all. */
export const GROCERY_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;
const uuid = z.string().uuid();

/** GET /api/babies/:babyId/grocery?from=YYYY-MM-DD (the caller's local today).
 * Every one of the 7 days must be a date too: from 9999-12-26 on, the last
 * would be in year 10000, which no YYYY-MM-DD (or the database) can hold. */
export const groceryQuerySchema = z.object({
  from: planDateSchema.refine(
    (from) => groceryDates(from).every((date) => planDateSchema.safeParse(date).success),
    "the 7 days must end by 9999-12-31",
  ),
});

/** What a row's icon and name need (the client's `foodPlate`). */
export const groceryFoodSchema = z.object({
  id: uuid,
  slug: z.string(),
  name: z.string(),
  category: foodCategorySchema,
  emoji: z.string().nullable(),
});
export type GroceryFood = z.infer<typeof groceryFoodSchema>;

export const groceryIngredientSchema = z.object({ food: groceryFoodSchema, quantityNote: z.string() });
export type GroceryIngredient = z.infer<typeof groceryIngredientSchema>;

export const groceryRecipeSchema = z.object({
  id: uuid,
  title: z.string(),
  /** How many unserved planned uses in the 7 days ("Planned twice"). */
  times: z.number().int().min(1),
  ingredients: z.array(groceryIngredientSchema),
  extras: z.array(extraIngredientSchema),
});
export type GroceryRecipe = z.infer<typeof groceryRecipeSchema>;

export const groceryListSchema = z.object({
  from: planDateSchema,
  /** The last of the 7 days, included. */
  to: planDateSchema,
  /** In plan order of each recipe's first planned use, served or not. */
  recipes: z.array(groceryRecipeSchema),
  /** Foods planned on their own, in the same order. */
  foods: z.array(z.object({ food: groceryFoodSchema, times: z.number().int().min(1) })),
});
export type GroceryList = z.infer<typeof groceryListSchema>;

/** A recipe as it is now: what the list reads for each planned recipe. */
export interface GroceryRecipeSource {
  /** In the recipe's own order (the server's: by food name). */
  ingredients: readonly GroceryIngredient[];
  extras: readonly ExtraIngredient[];
}

/** `from` and the 6 days after it (calendar arithmetic only). */
export function groceryDates(from: string): string[] {
  const start = parseCalendarDate(from);
  if (start === null) return [];
  return Array.from({ length: GROCERY_DAYS }, (_, i) => new Date(start + i * DAY_MS).toISOString().slice(0, 10));
}

/**
 * The list for the 7 days from `from`. `days` may hold other days (they are
 * skipped). A recipe or food takes its place at its FIRST planned use in the
 * 7 days, served or not, so serving one of its meals never moves it; only
 * unserved uses count, and one whose every use is served drops off. A recipe
 * `recipeOf` does not know, or one left with no rows, makes no card.
 */
export function buildGroceryList(
  days: readonly PlanDay[],
  from: string,
  recipeOf: (recipeId: string) => GroceryRecipeSource | undefined,
): GroceryList {
  const dates = groceryDates(from);
  const recipes = new Map<string, { title: string; leftOuts: Set<string>[] }>();
  const foods = new Map<string, { food: GroceryFood; times: number }>();
  const inRange = days.filter((day) => dates.includes(day.date)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  for (const day of inRange) {
    for (const meal of [...day.meals].sort((a, b) => a.position - b.position)) {
      const open = meal.served === null;
      for (const item of meal.items) {
        if (item.kind === "food") {
          const { id, slug, name, category, emoji } = item.food;
          const entry = foods.get(id) ?? { food: { id, slug, name, category, emoji: emoji ?? null }, times: 0 };
          if (open) entry.times += 1;
          foods.set(id, entry);
        } else if (item.kind === "recipe") {
          const entry = recipes.get(item.recipe.id) ?? { title: item.recipe.title, leftOuts: [] };
          if (open) entry.leftOuts.push(new Set(item.leftOut.map((food) => food.id)));
          recipes.set(item.recipe.id, entry);
        }
        // Storage: already made, nothing to buy.
      }
    }
  }

  const cards = [...recipes].flatMap(([id, { title, leftOuts }]): GroceryRecipe[] => {
    const recipe = leftOuts.length > 0 ? recipeOf(id) : undefined;
    if (!recipe) return [];
    // Listed when ANY planned use needs it; absent only when every one leaves it out.
    const ingredients = recipe.ingredients.filter((ingredient) => leftOuts.some((out) => !out.has(ingredient.food.id)));
    if (ingredients.length === 0 && recipe.extras.length === 0) return [];
    return [{ id, title, times: leftOuts.length, ingredients, extras: [...recipe.extras] }];
  });
  return {
    from,
    to: dates[dates.length - 1] ?? from,
    recipes: cards,
    foods: [...foods.values()].filter((entry) => entry.times > 0),
  };
}
