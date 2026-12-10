// Ledger 1171: the grocery list's rows, ticks, Select all and share text.
import { describe, expect, it } from "vitest";
import type { GroceryFood, GroceryList } from "@blw/shared";
import {
  ON_THEIR_OWN,
  TICK_DAYS,
  groceryCards,
  keepTicks,
  plannedLabel,
  rangeLabel,
  rowKeys,
  selectAll,
  selectAllState,
  shareText,
  timesLabel,
  toggleTick,
} from "./grocery.js";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const food = (n: number, name: string): GroceryFood => ({ id: id(n), slug: name.toLowerCase(), name, category: "fruit", emoji: null });
const BANANA = food(1, "Banana");
const EGG = food(2, "Egg");
const STRAWBERRY = food(3, "Strawberry");
const PANCAKES = id(101);
const STRIPS = id(102);

const LIST: GroceryList = {
  from: "2026-12-06",
  to: "2026-12-12",
  recipes: [
    {
      id: PANCAKES,
      title: "Pancakes",
      times: 2,
      ingredients: [
        { food: BANANA, quantityNote: "1 ripe banana, mashed" },
        { food: EGG, quantityNote: "1 egg" },
      ],
      extras: [{ name: "Cinnamon", quantityNote: "a pinch" }],
    },
    { id: STRIPS, title: "Strips", times: 1, ingredients: [{ food: EGG, quantityNote: "" }], extras: [{ name: "olive oil for the pan", quantityNote: "" }] },
  ],
  foods: [
    { food: STRAWBERRY, times: 3 },
    { food: BANANA, times: 2 },
    { food: EGG, times: 1 },
  ],
};
const KEYS = [`${PANCAKES}/food:${BANANA.id}`, `${PANCAKES}/food:${EGG.id}`, `${PANCAKES}/extra:cinnamon`, `${STRIPS}/food:${EGG.id}`, `${STRIPS}/extra:olive oil for the pan`, `food:${STRAWBERRY.id}`, `food:${BANANA.id}`, `food:${EGG.id}`];
const NOW = Date.parse("2026-12-06T17:00:00Z");
const DAY = 24 * 60 * 60 * 1000;

describe("labels", () => {
  it("a repeat reads twice / {n} times, never a sum", () => {
    expect([timesLabel(2), timesLabel(3), plannedLabel(2), plannedLabel(5)]).toEqual(["twice", "3 times", "Planned twice", "Planned 5 times"]);
  });
  it("the range is the plan's format", () => {
    expect(rangeLabel(LIST)).toBe("Dec 6 – 12");
    expect(rangeLabel({ from: "2026-12-29", to: "2027-01-04" })).toBe("Dec 29 – Jan 4");
  });
});

describe("groceryCards", () => {
  it("a card per recipe (ingredients, then extras), then On their own; one key per row", () => {
    const cards = groceryCards(LIST);
    expect(cards.map((card) => [card.title, card.times, card.rows.map((row) => `${row.name}|${row.note}|${row.times}`)])).toEqual([
      ["Pancakes", 2, ["Banana|1 ripe banana, mashed|1", "Egg|1 egg|1", "Cinnamon|a pinch|1"]],
      ["Strips", 1, ["Egg||1", "olive oil for the pan||1"]],
      [ON_THEIR_OWN, 1, ["Strawberry||3", "Banana||2", "Egg||1"]],
    ]);
    expect(cards[0]!.rows[2]!.icon).toEqual({ kind: "extra", name: "Cinnamon" });
    expect(cards[2]!.rows[0]!.icon).toEqual({ kind: "food", food: STRAWBERRY });
    // The same food in two recipes and on its own is three rows, three keys.
    expect(rowKeys(cards)).toEqual(KEYS);
  });
  it("an extra named twice in one recipe is two rows with two keys", () => {
    const recipe = { ...LIST.recipes[1]!, ingredients: [], extras: [{ name: "Olive oil", quantityNote: "1 tsp" }, { name: "olive oil", quantityNote: "for the pan" }] };
    expect(rowKeys(groceryCards({ ...LIST, recipes: [recipe], foods: [] }))).toEqual([`${STRIPS}/extra:olive oil`, `${STRIPS}/extra:olive oil#2`]);
  });
  it("no foods on their own: no On their own card; an empty list: no cards", () => {
    expect(groceryCards({ ...LIST, foods: [] }).map((card) => card.title)).toEqual(["Pancakes", "Strips"]);
    expect(groceryCards({ ...LIST, recipes: [], foods: [] })).toEqual([]);
  });
});

describe("tick lifetime", () => {
  it("a tick lasts 7 days from when it was made", () => {
    const ticks = { [KEYS[0]!]: NOW - TICK_DAYS * DAY + 1, [KEYS[1]!]: NOW - TICK_DAYS * DAY, [KEYS[2]!]: NOW };
    expect(keepTicks(ticks, KEYS, NOW)).toEqual({ [KEYS[0]!]: NOW - TICK_DAYS * DAY + 1, [KEYS[2]!]: NOW });
  });
  it("ledger 1177g: 7 days, literally: a tick 6.5 days old stays, 7.5 days old is gone", () => {
    expect(keepTicks({ [KEYS[0]!]: NOW - 6.5 * DAY, [KEYS[1]!]: NOW - 7.5 * DAY }, KEYS, NOW)).toEqual({ [KEYS[0]!]: NOW - 6.5 * DAY });
  });
  it("a tick goes when its row leaves the list (served or unplanned), even a fresh one", () => {
    expect(keepTicks({ "gone/food:x": NOW, [KEYS[5]!]: NOW }, KEYS, NOW)).toEqual({ [KEYS[5]!]: NOW });
    expect(keepTicks({ [KEYS[5]!]: NOW }, [], NOW)).toEqual({});
  });
  it("toggling goes by what the row shows and keeps every other stored tick", () => {
    const stored = { [KEYS[0]!]: NOW - 8 * DAY, other: NOW - DAY };
    const shown = keepTicks(stored, KEYS, NOW); // the 8-day-old tick shows unticked
    expect(toggleTick(stored, shown, KEYS[0]!, NOW)).toEqual({ [KEYS[0]!]: NOW, other: NOW - DAY });
    expect(toggleTick({ [KEYS[1]!]: NOW - DAY, other: 1 }, { [KEYS[1]!]: NOW - DAY }, KEYS[1]!, NOW)).toEqual({ other: 1 });
  });
});

describe("Select all", () => {
  it("is unchecked with no row ticked, mixed with some, checked with every row", () => {
    expect(selectAllState(KEYS, {})).toBe("none");
    expect(selectAllState(KEYS, { [KEYS[3]!]: NOW })).toBe("some");
    expect(selectAllState(KEYS, Object.fromEntries(KEYS.map((key) => [key, NOW])))).toBe("all");
  });
  it("unchecked or mixed ticks every row (a ticked row keeps its time); checked unticks every row; other stored ticks stay", () => {
    const fromNone = selectAll({ other: 1 }, {}, KEYS, NOW);
    expect(fromNone).toEqual({ other: 1, ...Object.fromEntries(KEYS.map((key) => [key, NOW])) });
    const earlier = NOW - DAY;
    const fromSome = selectAll({ [KEYS[3]!]: earlier }, { [KEYS[3]!]: earlier }, KEYS, NOW);
    expect(selectAllState(KEYS, fromSome)).toBe("all");
    expect(fromSome[KEYS[3]!]).toBe(earlier);
    expect(fromSome[KEYS[0]!]).toBe(NOW);
    expect(selectAll(fromNone, fromNone, KEYS, NOW)).toEqual({ other: 1 });
  });
});

describe("shareText", () => {
  it("plain text: the range, each recipe as a heading with its count, rows with their notes, On their own (lowercase counts)", () => {
    expect(shareText(LIST, {})).toBe(
      [
        "Grocery list, next 7 days (Dec 6 – 12)",
        "",
        "Pancakes (planned twice)",
        "- Banana (1 ripe banana, mashed)",
        "- Egg (1 egg)",
        "- Cinnamon (a pinch)",
        "",
        "Strips",
        "- Egg",
        "- olive oil for the pan",
        "",
        "On their own",
        "- Strawberry (planned 3 times)",
        "- Banana (planned twice)",
        "- Egg",
      ].join("\n"),
    );
  });
  it("sends only the rows not ticked; a card with every row ticked is left out", () => {
    const ticked = { [KEYS[0]!]: NOW, [KEYS[3]!]: NOW, [KEYS[4]!]: NOW, [KEYS[5]!]: NOW };
    expect(shareText(LIST, ticked)).toBe(
      [
        "Grocery list, next 7 days (Dec 6 – 12)",
        "",
        "Pancakes (planned twice)",
        "- Egg (1 egg)",
        "- Cinnamon (a pinch)",
        "",
        "On their own",
        "- Banana (planned twice)",
        "- Egg",
      ].join("\n"),
    );
  });
});
