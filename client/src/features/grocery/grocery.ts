// Ledger 1171: the grocery list's rows, ticks and share text as plain data, no
// React and no browser API, so a native shell can reuse them. The list itself
// comes from the server (shared `buildGroceryList`).
import type { GroceryFood, GroceryList } from "@blw/shared";
import { weekLabel } from "../plan/plan.js";

/** One tickable row. `key` is what its tick is stored under. */
export interface GroceryRow {
  key: string;
  name: string;
  /** The recipe's quantity note ("" for none). */
  note: string;
  /** How many times a food on its own is planned (1 elsewhere). */
  times: number;
  icon: { kind: "food"; food: GroceryFood } | { kind: "extra"; name: string };
}

/** A recipe card, or the "On their own" card. */
export interface GroceryCard {
  key: string;
  title: string;
  /** How many times the recipe is planned (1 on "On their own"). */
  times: number;
  rows: GroceryRow[];
}

export const ON_THEIR_OWN = "On their own";

/** "twice", "3 times": how a repeat reads (nothing is multiplied). */
export const timesLabel = (n: number): string => (n === 2 ? "twice" : `${n} times`);

/** The badge, and the muted line of a food on its own: "Planned twice". */
export const plannedLabel = (n: number): string => `Planned ${timesLabel(n)}`;

/** "Dec 6 – 12": the plan's date-range format. */
export const rangeLabel = (list: Pick<GroceryList, "from" | "to">): string => weekLabel([list.from, list.to]);

/** The cards in list order: each recipe (ingredients, then extras), then the foods on their own. */
export function groceryCards(list: GroceryList): GroceryCard[] {
  const cards: GroceryCard[] = list.recipes.map((recipe) => ({
    key: `recipe:${recipe.id}`,
    title: recipe.title,
    times: recipe.times,
    rows: [
      ...recipe.ingredients.map(({ food, quantityNote }) => ({
        key: `${recipe.id}/food:${food.id}`,
        name: food.name,
        note: quantityNote,
        times: 1,
        icon: { kind: "food" as const, food },
      })),
      ...recipe.extras.map((extra, index) => {
        // Only new input drops a repeated extra; an older recipe can still name one twice: two rows, two keys.
        const name = extra.name.toLowerCase();
        const repeat = recipe.extras.slice(0, index).filter((earlier) => earlier.name.toLowerCase() === name).length;
        return {
          key: `${recipe.id}/extra:${name}${repeat > 0 ? `#${repeat + 1}` : ""}`,
          name: extra.name,
          note: extra.quantityNote,
          times: 1,
          icon: { kind: "extra" as const, name: extra.name },
        };
      }),
    ],
  }));
  if (list.foods.length > 0) {
    cards.push({
      key: "on-their-own",
      title: ON_THEIR_OWN,
      times: 1,
      rows: list.foods.map(({ food, times }) => ({ key: `food:${food.id}`, name: food.name, note: "", times, icon: { kind: "food", food } })),
    });
  }
  return cards;
}

export const rowKeys = (cards: readonly GroceryCard[]): string[] => cards.flatMap((card) => card.rows.map((row) => row.key));

/** Row key -> when it was ticked (ms since the epoch). */
export type Ticks = Readonly<Record<string, number>>;

/** A tick lasts this long from when it was made. */
export const TICK_DAYS = 7;
const TICK_MS = TICK_DAYS * 24 * 60 * 60 * 1000;

/** The ticks still in force: rows on the list, ticked less than 7 days ago. */
export function keepTicks(ticks: Ticks, keys: readonly string[], now: number): Record<string, number> {
  const listed = new Set(keys);
  return Object.fromEntries(Object.entries(ticks).filter(([key, at]) => listed.has(key) && now - at < TICK_MS));
}

/** Ticks `key` (now) or unticks it, by what the row shows (`shown`); other stored ticks stay. */
export function toggleTick(stored: Ticks, shown: Ticks, key: string, now: number): Record<string, number> {
  const next = { ...stored };
  if (key in shown) delete next[key];
  else next[key] = now;
  return next;
}

export type SelectAllState = "none" | "some" | "all";

/** The Select all box: unchecked, mixed or checked. */
export function selectAllState(keys: readonly string[], shown: Ticks): SelectAllState {
  const ticked = keys.filter((key) => key in shown).length;
  return ticked === 0 ? "none" : ticked === keys.length ? "all" : "some";
}

/** Select all: checked unticks every row; unchecked or mixed ticks every row
 * (a row already ticked keeps its time). Other stored ticks stay. */
export function selectAll(stored: Ticks, shown: Ticks, keys: readonly string[], now: number): Record<string, number> {
  const next = { ...stored };
  const all = selectAllState(keys, shown) === "all";
  for (const key of keys) {
    if (all) delete next[key];
    else next[key] = shown[key] ?? now;
  }
  return next;
}

/** What Share list sends: plain text, only the rows not ticked yet. */
export function shareText(list: GroceryList, ticked: Ticks): string {
  const blocks = groceryCards(list).flatMap((card) => {
    const rows = card.rows.filter((row) => !(row.key in ticked));
    if (rows.length === 0) return [];
    const head = card.times > 1 ? `${card.title} (planned ${timesLabel(card.times)})` : card.title;
    const line = (row: GroceryRow) => {
      const detail = row.times > 1 ? `planned ${timesLabel(row.times)}` : row.note;
      return `- ${row.name}${detail ? ` (${detail})` : ""}`;
    };
    return [[head, ...rows.map(line)].join("\n")];
  });
  return [`Grocery list, next 7 days (${rangeLabel(list)})`, ...blocks].join("\n\n");
}
