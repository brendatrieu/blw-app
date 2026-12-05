// Ledger 1171: the grocery list's markup in each state (loading, error,
// empty, list, all ticked), rendered to a string with its data hooks mocked.
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GroceryFood, GroceryList } from "@blw/shared";

const h = vi.hoisted(() => ({
  baby: { activeBaby: { id: "baby-1" } as { id: string } | null, isLoading: false },
  grocery: {} as Record<string, unknown>,
  groceryArgs: [] as unknown[][],
  ticks: {} as Record<string, number>,
}));
vi.mock("../../components/ui/BackButton.js", () => ({ BackButton: () => null }));
vi.mock("../babies/useActiveBaby.js", () => ({ useActiveBaby: () => h.baby }));
vi.mock("../plan/hooks.js", () => ({
  useGroceryList: (...args: unknown[]) => {
    h.groceryArgs.push(args);
    return h.grocery;
  },
}));
vi.mock("./ticks.js", () => ({ loadTicks: () => h.ticks, saveTicks: () => undefined }));
vi.mock("../plan/plan.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../plan/plan.js")>()),
  deviceTimeZone: () => "UTC",
}));

import { GroceryPage } from "./GroceryPage.js";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const food = (n: number, name: string, slug = name.toLowerCase()): GroceryFood => ({ id: id(n), slug, name, category: "fruit", emoji: null });
const BANANA = food(1, "Banana");
const STRAWBERRY = food(3, "Strawberry");
const LIST: GroceryList = {
  from: "2026-12-06",
  to: "2026-12-12",
  recipes: [
    {
      id: id(101),
      title: "Banana Pancakes",
      times: 2,
      ingredients: [{ food: BANANA, quantityNote: "1 ripe banana, mashed" }],
      extras: [{ name: "olive oil", quantityNote: "for the pan" }],
    },
    { id: id(102), title: "Strips", times: 1, ingredients: [{ food: food(2, "Beef"), quantityNote: "115g" }], extras: [] },
  ],
  foods: [
    { food: STRAWBERRY, times: 3 },
    { food: BANANA, times: 1 },
  ],
};
const KEYS = [`${id(101)}/food:${BANANA.id}`, `${id(101)}/extra:olive oil`, `${id(102)}/food:${id(2)}`, `food:${STRAWBERRY.id}`, `food:${BANANA.id}`];
const NOW = Date.parse("2026-12-06T17:00:00Z");
const loaded = (data: GroceryList) => ({ data, isPending: false, isSuccess: true, isFetchedAfterMount: true, isFetching: false });

const render = () => renderToString(createElement(MemoryRouter, null, createElement(GroceryPage)));
const checkboxes = (html: string) => html.match(/<input type="checkbox"[^>]*>/g) ?? [];
const shareButton = (html: string) => html.match(/<button[^>]*>(?:(?!<\/button>).)*Share list<\/button>/)?.[0] ?? "";

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  h.baby = { activeBaby: { id: "baby-1" }, isLoading: false };
  h.grocery = loaded(LIST);
  h.groceryArgs.length = 0;
  h.ticks = {};
});
afterEach(() => vi.useRealTimers());

describe("GroceryPage markup (ledger 1171)", () => {
  it("asks for the active baby's 7 days from the device's today, and says so under the title", () => {
    const html = render();
    expect(h.groceryArgs[0]).toEqual(["baby-1", "2026-12-06"]);
    expect(html).toContain(">Grocery list</h1>");
    expect(html).toContain(">Next 7 days · <!-- -->Dec 6 – 12</p>");
  });

  it("loading (the baby, or the list): skeletons, no Select all, Share list disabled", () => {
    h.baby = { activeBaby: null, isLoading: true };
    h.grocery = { data: undefined, isPending: true };
    for (const html of [render(), ((h.baby = { activeBaby: { id: "baby-1" }, isLoading: false }), render())]) {
      expect(html).toContain('aria-label="Loading"');
      expect(html).not.toContain("Select all");
      expect(shareButton(html)).toContain(`disabled=""`);
    }
  });

  it("error: the plan pages' danger line", () => {
    h.grocery = { data: undefined, isPending: false, isError: true };
    const html = render();
    expect(html).toContain("Couldn&#x27;t load the grocery list.");
    expect(html).not.toContain("Select all");
    expect(shareButton(html)).toContain(`disabled=""`);
  });

  it("empty: what shows up here and a way to plan, no Select all, Share list disabled", () => {
    h.grocery = loaded({ ...LIST, recipes: [], foods: [] });
    const html = render();
    expect(html).toContain("Nothing to buy for the next 7 days");
    expect(html).toContain("Foods and recipes planned for the next 7 days show up here until they&#x27;re served.");
    expect(html).toMatch(/<a [^>]*href="\/plan"[^>]*>Plan these days<\/a>/);
    expect(html).not.toContain("Select all");
    expect(shareButton(html)).toContain(`disabled=""`);
  });

  it("no baby yet: the plan's own Add a baby first", () => {
    h.baby = { activeBaby: null, isLoading: false };
    expect(render()).toContain("Add a baby first");
  });

  it("the list: Select all first, a card per recipe with its badge, then On their own; every row a labelled checkbox", () => {
    const html = render();
    expect(shareButton(html)).not.toContain(`disabled=""`);
    expect(html.indexOf("Select all")).toBeLessThan(html.indexOf("Banana Pancakes"));
    const headings = [...html.matchAll(/<h2 [^>]*>([^<]*)<\/h2>/g)].map((match) => match[1]);
    expect(headings).toEqual(["Banana Pancakes", "Strips", "On their own"]);
    // The badge on the repeated recipe only, in the count chip's look.
    expect(html.match(/>Planned twice</g)).toHaveLength(1);
    expect(html).toMatch(/class="[^"]*text-\[var\(--color-count-text\)\][^"]*">Planned twice</);
    // Rows: name, then its quantity note or (on their own, repeated) the muted count.
    for (const text of ["1 ripe banana, mashed", "for the pan", "115g", "Planned 3 times"]) expect(html).toContain(`>${text}</span>`);
    expect(html).not.toContain("Planned 1 times");
    // Select all + 5 rows; each box sits in a label holding the row's name, >= 48px tall.
    expect(checkboxes(html)).toHaveLength(1 + KEYS.length);
    const rows = html.match(/<label class="flex min-h-12[^"]*">(?:(?!<\/label>).)*<\/label>/g) ?? [];
    expect(rows).toHaveLength(KEYS.length);
    expect(rows.map((row) => row.match(/font-semibold[^"]*">([^<]*)</)?.[1])).toEqual(["Banana", "olive oil", "Beef", "Strawberry", "Banana"]);
    for (const row of rows) expect(row).toMatch(/^<label[^>]*><input type="checkbox"/);
    expect(html).not.toContain("line-through");
    // Select all: unchecked, one >= 44px label holding the box and its words.
    expect(html).toMatch(/<label class="flex min-h-11 [^"]*"><input type="checkbox" class="size-6 shrink-0 accent-\[var\(--color-accent\)\]"\/>Select all<\/label>/);
  });

  it("all ticked: every row struck through and muted in place, Select all checked, Share list disabled", () => {
    h.ticks = Object.fromEntries(KEYS.map((key) => [key, NOW]));
    const html = render();
    expect(checkboxes(html).every((box) => box.includes('checked=""'))).toBe(true);
    expect(html.match(/text-\[var\(--color-text-muted\)\] line-through/g)).toHaveLength(KEYS.length);
    expect(shareButton(html)).toContain(`disabled=""`);
    // Same order as unticked: nothing moves.
    const headings = [...html.matchAll(/<h2 [^>]*>([^<]*)<\/h2>/g)].map((match) => match[1]);
    expect(headings).toEqual(["Banana Pancakes", "Strips", "On their own"]);
  });

  it("some ticked: only those rows struck; Select all not checked (mixed is set on the box, see the handlers test)", () => {
    h.ticks = { [KEYS[3]!]: NOW, "gone/food:x": NOW };
    const html = render();
    const boxes = checkboxes(html);
    expect(boxes.filter((box) => box.includes('checked=""'))).toHaveLength(1);
    expect(boxes[0]).not.toContain('checked=""');
    expect(html).toMatch(/line-through">Strawberry</);
    expect(shareButton(html)).not.toContain(`disabled=""`);
  });
});
