// Ledger 1171: the grocery list's behaviour. Called as a plain function with
// React's hooks mocked (node env, no DOM): ticking a row, Select all's three
// states and its toggling, the ticks' lifetime (never dropped while the list
// is loading or restoring), and Share list.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GroceryFood, GroceryList } from "@blw/shared";

const h = vi.hoisted(() => ({
  i: 0,
  states: [] as unknown[],
  effects: [] as Array<() => void>,
  baby: { activeBaby: { id: "baby-1" } as { id: string } | null, isLoading: false },
  grocery: {} as Record<string, unknown>,
  stored: {} as Record<string, Record<string, number>>,
  saves: [] as Array<[string, Record<string, number>]>,
}));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useEffect: (effect: () => void) => h.effects.push(effect),
  useState: (init: unknown) => {
    const i = h.i++;
    if (!(i in h.states)) h.states[i] = typeof init === "function" ? (init as () => unknown)() : init;
    return [h.states[i], (value: unknown) => (h.states[i] = value)];
  },
}));
vi.mock("../../components/ui/BackButton.js", () => ({ BackButton: () => null }));
vi.mock("../babies/useActiveBaby.js", () => ({ useActiveBaby: () => h.baby }));
vi.mock("../plan/hooks.js", () => ({ useGroceryList: () => h.grocery }));
vi.mock("./ticks.js", () => ({
  loadTicks: (babyId: string) => h.stored[babyId] ?? {},
  saveTicks: (babyId: string, ticks: Record<string, number>) => {
    h.saves.push([babyId, ticks]);
    h.stored[babyId] = ticks;
  },
}));
vi.mock("../plan/plan.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../plan/plan.js")>()),
  deviceTimeZone: () => "UTC",
}));

import { PageHeader } from "../../components/ui/PageHeader.js";
import { GroceryPage, GroceryRowItem } from "./GroceryPage.js";
import { shareText } from "./grocery.js";

interface El {
  type: unknown;
  ref?: unknown;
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
const text = (node: unknown): string =>
  Array.isArray(node) ? node.map(text).join("") : typeof node === "string" || typeof node === "number" ? String(node) : node && typeof node === "object" && "props" in node ? text((node as El).props.children) : "";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const food = (n: number, name: string): GroceryFood => ({ id: id(n), slug: name.toLowerCase(), name, category: "fruit", emoji: null });
const LIST: GroceryList = {
  from: "2026-12-06",
  to: "2026-12-12",
  recipes: [{ id: id(101), title: "Pancakes", times: 2, ingredients: [{ food: food(1, "Banana"), quantityNote: "1 banana" }], extras: [{ name: "cinnamon", quantityNote: "" }] }],
  foods: [{ food: food(3, "Strawberry"), times: 3 }],
};
const [BANANA, CINNAMON, STRAWBERRY] = [`${id(101)}/food:${id(1)}`, `${id(101)}/extra:cinnamon`, `food:${id(3)}`] as const;
const KEYS = [BANANA, CINNAMON, STRAWBERRY];
const NOW = Date.parse("2026-12-06T17:00:00Z");
const DAY = 24 * 60 * 60 * 1000;
/** The server answered on this visit. */
const answered = { data: LIST, isPending: false, isSuccess: true, isFetchedAfterMount: true, isFetching: false, fetchStatus: "idle" };

function render(): El {
  h.i = 0;
  h.effects.length = 0;
  return (GroceryPage as unknown as () => El)();
}
const runEffects = () => [...h.effects].forEach((effect) => effect());
const rows = (tree: El) => findAll(tree, (el) => el.type === GroceryRowItem);
const checked = (tree: El) => rows(tree).filter((row) => row.props.checked).map((row) => (row.props.row as { key: string }).key);
const selectAllBox = (tree: El) => findAll(tree, (el) => el.type === "input")[0]!;
const shareButton = (tree: El) => findAll(tree, (el) => el.type === PageHeader)[0]!.props.action as El;
/** Share list runs async behind a void click handler: let it finish. */
async function tapShare(tree: El) {
  (shareButton(tree).props.onClick as () => void)();
  await new Promise((resolve) => setTimeout(resolve, 0));
}
/** The box as the browser would hold it after this render's ref callback. */
function boxState(tree: El) {
  const input = selectAllBox(tree);
  const box = { indeterminate: false };
  (input.ref as (el: unknown) => void)(box);
  return { checked: input.props.checked, mixed: box.indeterminate };
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  h.states = [];
  h.baby = { activeBaby: { id: "baby-1" }, isLoading: false };
  h.grocery = answered;
  h.stored = {};
  h.saves.length = 0;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("ticking a row", () => {
  it("ticks it now, stays in place, and is stored for the active baby; ticking again unticks it", () => {
    let tree = render();
    (rows(tree)[1]!.props.onToggle as () => void)();
    expect(h.saves).toEqual([["baby-1", { [CINNAMON]: NOW }]]);
    tree = render();
    expect(checked(tree)).toEqual([CINNAMON]);
    expect(rows(tree).map((row) => (row.props.row as { key: string }).key)).toEqual(KEYS);
    (rows(tree)[1]!.props.onToggle as () => void)();
    expect(h.saves[1]).toEqual(["baby-1", {}]);
    expect(checked(render())).toEqual([]);
  });

  it("each baby has its own ticks", () => {
    h.stored = { "baby-1": { [BANANA]: NOW }, "baby-2": { [STRAWBERRY]: NOW } };
    expect(checked(render())).toEqual([BANANA]);
    h.baby = { activeBaby: { id: "baby-2" }, isLoading: false };
    expect(checked(render())).toEqual([STRAWBERRY]);
  });

  it("switching babies after a tick shows the other baby's stored ticks, not the tick just made", () => {
    h.stored = { "baby-2": { [STRAWBERRY]: NOW } };
    (rows(render())[0]!.props.onToggle as () => void)();
    expect(checked(render())).toEqual([BANANA]);
    h.baby = { activeBaby: { id: "baby-2" }, isLoading: false };
    expect(checked(render())).toEqual([STRAWBERRY]);
    h.baby = { activeBaby: { id: "baby-1" }, isLoading: false };
    expect(checked(render())).toEqual([BANANA]);
  });
});

describe("Select all", () => {
  it("unchecked with none ticked; tapping ticks every row; checked then; tapping again unticks every row", () => {
    let tree = render();
    expect(boxState(tree)).toEqual({ checked: false, mixed: false });
    (selectAllBox(tree).props.onChange as () => void)();
    expect(h.saves.at(-1)).toEqual(["baby-1", { [BANANA]: NOW, [CINNAMON]: NOW, [STRAWBERRY]: NOW }]);
    tree = render();
    expect(checked(tree)).toEqual(KEYS);
    expect(boxState(tree)).toEqual({ checked: true, mixed: false });
    expect(shareButton(tree).props.disabled).toBe(true);
    (selectAllBox(tree).props.onChange as () => void)();
    expect(h.saves.at(-1)).toEqual(["baby-1", {}]);
    tree = render();
    expect(checked(tree)).toEqual([]);
    expect(shareButton(tree).props.disabled).toBe(false);
  });

  it("mixed when some are ticked; tapping ticks the rest (earlier ticks keep their time)", () => {
    h.stored = { "baby-1": { [STRAWBERRY]: NOW - DAY } };
    let tree = render();
    expect(boxState(tree)).toEqual({ checked: false, mixed: true });
    (selectAllBox(tree).props.onChange as () => void)();
    expect(h.saves.at(-1)).toEqual(["baby-1", { [STRAWBERRY]: NOW - DAY, [BANANA]: NOW, [CINNAMON]: NOW }]);
    tree = render();
    expect(boxState(tree)).toEqual({ checked: true, mixed: false });
  });

  it("is not there while the list loads, failed, or is empty", () => {
    for (const grocery of [{ data: undefined, isPending: true }, { data: undefined, isPending: false, isError: true }, { ...answered, data: { ...LIST, recipes: [], foods: [] } }]) {
      h.grocery = grocery;
      const tree = render();
      expect(findAll(tree, (el) => el.type === "input")).toEqual([]);
      expect(text(tree)).not.toContain("Select all");
    }
  });
});

describe("tick lifetime (7 days, or until the row leaves the list; never dropped while loading)", () => {
  const STORED = { [BANANA]: NOW - 8 * DAY, [CINNAMON]: NOW - 6 * DAY, "gone/food:x": NOW };

  it("while the list loads or restores, or a refetch failed, nothing is dropped from storage", () => {
    for (const grocery of [
      { data: undefined, isPending: true, isSuccess: false, isFetchedAfterMount: false, isFetching: true, fetchStatus: "fetching" }, // loading
      { data: undefined, isPending: true, isSuccess: false, isFetchedAfterMount: false, isFetching: false, fetchStatus: "paused" }, // restoring / offline
      { ...answered, isFetchedAfterMount: false, isFetching: true, fetchStatus: "fetching" }, // the cached list shown while it refetches
      { ...answered, isFetchedAfterMount: false }, // the cached list, not refetched yet
      // Offline, the refetch waits for the network: paused, which isFetching
      // does not count. (A restore landing after mount copies the saved fetch
      // count, so isFetchedAfterMount can read true for a restored list.)
      { ...answered, isFetching: false, fetchStatus: "paused" },
      { ...answered, isSuccess: false, isError: true }, // the refetch failed: the old list stays on screen
    ]) {
      h.grocery = grocery;
      h.stored = { "baby-1": { ...STORED } };
      render();
      runEffects();
      expect(h.saves).toEqual([]);
    }
    // The cached list shows only the ticks still in force meanwhile.
    expect(checked(render())).toEqual([CINNAMON]);
  });

  it("once the server has answered, storage keeps only the ticks still in force", () => {
    h.stored = { "baby-1": { ...STORED } };
    render();
    runEffects();
    expect(h.saves).toEqual([["baby-1", { [CINNAMON]: NOW - 6 * DAY }]]);
    // Nothing more to drop: no further writes.
    render();
    runEffects();
    expect(h.saves).toHaveLength(1);
  });

  it("a tick past 7 days shows unticked, and tapping that row ticks it again", () => {
    h.stored = { "baby-1": { [BANANA]: NOW - 8 * DAY } };
    h.grocery = { ...answered, isFetching: true, fetchStatus: "fetching" };
    const tree = render();
    expect(checked(tree)).toEqual([]);
    (rows(tree)[0]!.props.onToggle as () => void)();
    expect(h.saves.at(-1)).toEqual(["baby-1", { [BANANA]: NOW }]);
  });
});

describe("Share list", () => {
  it("opens the share sheet with the unticked rows as plain text", async () => {
    const share = vi.fn(async (_data: { title: string; text: string }) => undefined);
    vi.stubGlobal("navigator", { share });
    h.stored = { "baby-1": { [CINNAMON]: NOW } };
    await tapShare(render());
    expect(share).toHaveBeenCalledWith({ title: "Grocery list", text: shareText(LIST, { [CINNAMON]: NOW }) });
    expect(share.mock.calls[0]?.[0].text).toBe(
      ["Grocery list, next 7 days (Dec 6 – 12)", "", "Pancakes (planned twice)", "- Banana (1 banana)", "", "On their own", "- Strawberry (planned 3 times)"].join("\n"),
    );
  });

  it("closing the sheet copies nothing; with no sheet, or a failing one, it copies and says so", async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal("navigator", { share: vi.fn(async () => Promise.reject(new DOMException("closed", "AbortError"))), clipboard: { writeText } });
    await tapShare(render());
    expect(writeText).not.toHaveBeenCalled();
    expect(text(render())).not.toContain("Copied the list.");

    vi.stubGlobal("navigator", { share: vi.fn(async () => Promise.reject(new DOMException("no", "NotAllowedError"))), clipboard: { writeText } });
    await tapShare(render());
    expect(writeText).toHaveBeenCalledTimes(1);

    vi.stubGlobal("navigator", { clipboard: { writeText } });
    await tapShare(render());
    expect(writeText).toHaveBeenLastCalledWith(shareText(LIST, {}));
    const status = findAll(render(), (el) => el.props.role === "status")[0]!;
    expect(text(status)).toBe("Copied the list. Paste it anywhere.");
  });

  it("is disabled while the list loads, when it is empty, and when every row is ticked", () => {
    h.grocery = { data: undefined, isPending: true };
    expect(shareButton(render()).props.disabled).toBe(true);
    h.grocery = { ...answered, data: { ...LIST, recipes: [], foods: [] } };
    expect(shareButton(render()).props.disabled).toBe(true);
    h.grocery = answered;
    h.stored = { "baby-1": Object.fromEntries(KEYS.map((key) => [key, NOW])) };
    expect(shareButton(render()).props.disabled).toBe(true);
    h.stored = { "baby-1": { [BANANA]: NOW } };
    expect(shareButton(render()).props.disabled).toBe(false);
  });
});
