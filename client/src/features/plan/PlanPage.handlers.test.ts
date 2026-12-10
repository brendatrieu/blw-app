// The meal plan page (ledger 904, CD-Plan-Day): which week it asks for, the
// strip, ‹ › (no Today button, ledger 1045), the selected day's meals and the Daily meals link;
// step 4.2: "+ Add a meal", ⋮ Copy to… and "Copied to {n} meals".
// Called as a plain function with its hooks mocked (node env, no DOM); the
// day is pinned with fake timers in UTC.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PlanResponse } from "@blw/shared";

const h = vi.hoisted(() => ({
  search: new URLSearchParams(),
  setSearch: [] as Array<[unknown, unknown]>,
  // useState: Copy's meal, then the count.
  i: 0,
  states: [] as unknown[],
  baby: { activeBaby: { id: "baby-1" } as { id: string } | null, isLoading: false },
  plan: { data: undefined as PlanResponse | undefined, isLoading: false, isError: false, isFetching: false },
  planArgs: [] as unknown[][],
  // useOneTapServe: what the cards asked to serve, and its state.
  serves: [] as unknown[][],
  oneTap: { pendingSlot: null as string | null, failedSlot: null as string | null },
  effects: [] as Array<[() => void, unknown[]]>,
}));

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  // Effects are kept, to run by hand: [0] the 951 "Copied" reveal, [1] A-N3's scroll padding.
  useEffect: (effect: () => void, deps: unknown[]) => h.effects.push([effect, deps]),
  useState: (init: unknown) => {
    const i = h.i++;
    if (!(i in h.states)) h.states[i] = init;
    return [h.states[i], (value: unknown) => (h.states[i] = value)];
  },
}));
vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useSearchParams: () => [h.search, (next: unknown, options: unknown) => h.setSearch.push([next, options])],
}));
vi.mock("../../components/ui/BackButton.js", () => ({ BackButton: () => null }));
vi.mock("../babies/useActiveBaby.js", () => ({ useActiveBaby: () => h.baby }));
vi.mock("./hooks.js", () => ({
  usePlan: (...args: unknown[]) => {
    h.planArgs.push(args);
    return h.plan;
  },
  useOneTapServe: () => ({ ...h.oneTap, serve: (...args: unknown[]) => h.serves.push(args) }),
}));
vi.mock("./plan.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./plan.js")>()),
  deviceTimeZone: () => "UTC",
}));

import { EmptyState } from "../../components/ui/EmptyState.js";
import { PageHeader } from "../../components/ui/PageHeader.js";
import { SkeletonList } from "../../components/ui/Skeleton.js";
import { CopySheet } from "./CopySheet.js";
import { PlanMealCard } from "./PlanMealCard.js";
import { DAY_STRIP_ID, PLAN_PILL, PlanPage, padScrollForStrip, revealBelowStrip } from "./PlanPage.js";
import { Link } from "react-router-dom";

interface El {
  type: unknown;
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
const byLabel = (tree: unknown, label: string) => findAll(tree, (el) => el.props["aria-label"] === label)[0];
const buttons = (tree: unknown) => findAll(tree, (el) => el.type === "button");
const byText = (tree: unknown, label: string) => buttons(tree).find((el) => text(el.props.children).trim() === label);
const dayButtons = (tree: unknown) => findAll(findAll(tree, (el) => el.props.role === "group")[0], (el) => el.type === "button");
const click = (el: El | undefined) => (el!.props.onClick as () => void)();
/** The header's Daily meals pill: PageHeader's `action`. */
const dailyMeals = (tree: unknown) => findAll(tree, (el) => el.type === PageHeader)[0]!.props.action as El;

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const meal = (n: number, name: string, items: unknown[] = []) => ({ slotId: id(n), name, time: null, position: n, served: null, items });
const week = (from: string, planned: string[]): PlanResponse => ({
  today: "2026-10-14",
  dailyMeals: [{ id: id(1), name: "Breakfast", time: "07:30" }],
  days: Array.from({ length: 7 }, (_, index) => {
    const date = new Date(Date.parse(`${from}T00:00:00Z`) + index * 86_400_000).toISOString().slice(0, 10);
    return {
      date,
      planned: planned.includes(date),
      meals: [meal(1, "Breakfast", planned.includes(date) ? [{ kind: "food", id: id(9) }] : []), meal(2, `Lunch ${date}`)],
    };
  }) as PlanResponse["days"],
});

function render(): El {
  h.i = 0;
  h.effects.length = 0;
  return (PlanPage as unknown as () => El)();
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-10-14T15:00:00Z"), toFake: ["Date"] });
  h.search = new URLSearchParams();
  h.states = [];
  h.setSearch.length = 0;
  h.baby = { activeBaby: { id: "baby-1" }, isLoading: false };
  h.plan = { data: week("2026-10-11", ["2026-10-13", "2026-10-14"]), isLoading: false, isError: false, isFetching: false };
  h.planArgs.length = 0;
  h.serves.length = 0;
  h.oneTap = { pendingSlot: null, failedSlot: null };
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("PlanPage (CD-Plan-Day)", () => {
  it("opens on today: asks for its Sunday-to-Saturday week (969), presses today, and lists today's meals", () => {
    const tree = render();
    expect(h.planArgs).toEqual([["baby-1", "2026-10-11", "2026-10-17"]]);
    expect(findAll(tree, (el) => el.type === PageHeader)[0]!.props.title).toBe("Meal Plan");
    expect(text(findAll(tree, (el) => el.props["aria-live"] === "polite")[0])).toBe("Oct 11 – 17");
    const days = dayButtons(tree);
    expect(days.map((day) => text(day.props.children))).toEqual(["S11", "M12", "T13", "W14", "T15", "F16", "S17"]);
    expect(days.map((day) => day.props["aria-pressed"])).toEqual([false, false, false, true, false, false, false]);
    expect(days.map((day) => day.props["aria-current"])).toEqual([undefined, undefined, undefined, "date", undefined, undefined, undefined]);
    expect(days[0]!.props["aria-label"]).toBe("Sunday, October 11");
    expect(days[3]!.props["aria-label"]).toBe("Wednesday, October 14");
    // No Today button (ledger 1045).
    expect(byText(tree, "Today")).toBeUndefined();
    const cards = findAll(tree, (el) => el.type === PlanMealCard);
    expect(cards.map((card) => [card.props.date, card.props.today, (card.props.meal as { name: string }).name])).toEqual([
      ["2026-10-14", "2026-10-14", "Breakfast"],
      ["2026-10-14", "2026-10-14", "Lunch 2026-10-14"],
    ]);
    // ⋮ Move up / Move down (909) work from the shown day's order.
    expect(cards.map((card) => card.props.daySlotIds)).toEqual(cards.map(() => cards.map((card) => (card.props.meal as { slotId: string }).slotId)));
  });

  it("each card's Serve goes to the one-tap hook with its day and today; the in-flight and failed meal are told apart", () => {
    h.oneTap = { pendingSlot: id(1), failedSlot: id(2) };
    const cards = findAll(render(), (el) => el.type === PlanMealCard);
    expect(cards.map((card) => [card.props.serving, card.props.serveFailed])).toEqual([
      [true, false],
      [false, true],
    ]);
    (cards[1]!.props.onServe as () => void)();
    expect(h.serves.map(([date, today, meal]) => [date, today, (meal as { name: string }).name])).toEqual([
      ["2026-10-14", "2026-10-14", "Lunch 2026-10-14"],
    ]);
  });

  it("shows no has-food-planned dot: a day cell is just weekday + date on equal top and bottom padding (ledger 1108)", () => {
    for (const day of dayButtons(render())) {
      expect(findAll(day, (el) => el.type === "span")).toHaveLength(2);
      expect(String(day.props.className)).toContain(" py-1.5 ");
      expect(String(day.props.className)).not.toMatch(/\bp[tb]-/);
    }
  });

  it("outlines today (aria-current) whichever day is picked, in its own thin ring (ledger 1115); the picked day keeps the apricot fill; no accent number (ledger 1017)", () => {
    const look = (tree: El) =>
      dayButtons(tree).map((day) => {
        const classes = String(day.props.className);
        const number = String(findAll(day, (el) => el.type === "span")[1]!.props.className);
        return [
          classes.includes("bg-[var(--color-apricot)]") ? "fill" : "",
          classes.includes("inset-ring-[length:var(--plan-today-ring)] inset-ring-[var(--color-plan-today)]") && !classes.includes("color-accent") ? "ring" : "",
          day.props["aria-current"] === "date" ? "current" : "",
          number.includes("text-[var(--color-accent)]") ? "accent" : "",
        ].join(" ").trim();
      });
    expect(look(render())).toEqual(["", "", "", "fill ring current", "", "", ""]); // today picked
    h.search = new URLSearchParams({ date: "2026-10-16" });
    expect(look(render())).toEqual(["", "", "", "ring current", "", "fill", ""]);
  });

  it("‹ › move a week, to its Sunday (ledger 1175); a day button selects that day; all in place of the URL entry", () => {
    const tree = render();
    click(byLabel(tree, "Previous week"));
    click(byLabel(tree, "Next week"));
    click(dayButtons(tree)[4]);
    expect(h.setSearch).toEqual([
      [{ date: "2026-10-04" }, { replace: true }],
      [{ date: "2026-10-18" }, { replace: true }],
      [{ date: "2026-10-15" }, { replace: true }],
    ]);
  });

  it("‹ › land on that week's Sunday; the week holding today lands on today, no ?date (ledgers 1173, 1175)", () => {
    // Today is Wed Oct 14 (week Oct 11 – 17).
    const step = (from: string | null, arrow: string) => {
      h.search = new URLSearchParams(from ? { date: from } : {});
      h.setSearch.length = 0;
      click(byLabel(render(), arrow));
      return h.setSearch[0];
    };
    expect(step(null, "Next week")).toEqual([{ date: "2026-10-18" }, { replace: true }]);
    expect(step("2026-10-28", "Previous week")).toEqual([{ date: "2026-10-18" }, { replace: true }]);
    expect(step("2026-10-22", "Previous week")).toEqual([{}, { replace: true }]);
    expect(step("2026-10-04", "Next week")).toEqual([{}, { replace: true }]);
    expect(step("2026-10-10", "Next week")).toEqual([{}, { replace: true }]);
    expect(step("2026-09-23", "Next week")).toEqual([{ date: "2026-09-27" }, { replace: true }]);
    // Today is Sun Oct 11: this week's Sunday is today itself.
    vi.setSystemTime(new Date("2026-10-11T15:00:00Z"));
    expect(step("2026-10-21", "Previous week")).toEqual([{}, { replace: true }]);
  });

  it("keeps the day strip pinned under the app header: sticky in flow, between cards and header, the strip frosted like a bar (ledgers 951, 1079)", () => {
    const strip = findAll(render(), (el) => el.props.id === DAY_STRIP_ID)[0]!;
    const classes = String(strip.props.className).split(" ");
    expect(classes).toEqual(expect.arrayContaining(["sticky", "z-[15]", "-mx-4", "px-4", "pb-1.5", "-mb-1.5"]));
    expect(classes).not.toContain("fixed");
    // Round 15: the box is clear (no page-colour band across the glow) ...
    expect(classes.filter((c) => c.startsWith("bg-"))).toEqual([]);
    expect(strip.props.style).toEqual({ top: "var(--header-height)" });
    // It holds the Days group itself; the week row (‹ ›) stays outside and scrolls away.
    const group = strip.props.children as El;
    expect([group.props.role, group.props["aria-label"]]).toEqual(["group", "Days"]);
    // ... and the strip itself is the frosted bar, the bars' hairline, no opaque fill.
    const groupClasses = String(group.props.className).split(" ");
    expect(groupClasses).toEqual(expect.arrayContaining(["app-frost", "border", "border-[var(--color-bar-hairline)]"]));
    expect(groupClasses.filter((c) => c.startsWith("bg-"))).toEqual([]);
    expect(findAll(strip, (el) => el.props["aria-label"] === "Previous week")).toEqual([]);
  });

  it("a day picked while the strip is pinned scrolls back to show what was under it (ledger 951)", () => {
    const box = (top: number, bottom: number) => ({ getBoundingClientRect: () => ({ top, bottom }) });
    const scrolls: number[] = [];
    vi.stubGlobal("window", { scrollBy: (_x: number, y: number) => scrolls.push(y) });
    // Under it by 140px: back by 140. Just below it, or no strip: no scroll.
    revealBelowStrip({ ...box(52, 128), nextElementSibling: box(-12, 0) } as unknown as Element);
    revealBelowStrip({ ...box(52, 128), nextElementSibling: box(128, 160) } as unknown as Element);
    revealBelowStrip({ ...box(52, 128), nextElementSibling: null } as unknown as Element);
    revealBelowStrip(null);
    expect(scrolls).toEqual([-140]);
    // The page asks for its strip on every pick (day, ‹ ›, a Copy's day).
    const asked: string[] = [];
    vi.stubGlobal("document", { getElementById: (id: string) => (asked.push(id), { ...box(52, 128), nextElementSibling: box(100, 120) }) });
    const tree = render();
    click(dayButtons(tree)[4]);
    click(byLabel(tree, "Next week"));
    expect(asked).toEqual([DAY_STRIP_ID, DAY_STRIP_ID]);
    expect(scrolls).toEqual([-140, -28, -28]);
    // Nothing copied: the effect does nothing (so a page opened scrolled, as on Back, stays put).
    h.effects[0]![0]();
    expect(asked).toHaveLength(2);
    // After a Copy (the sheet closed in the same render), the effect reveals "Copied".
    (findAll(render(), (el) => el.type === CopySheet)[0]!.props.onCopied as (filled: number, date: string) => void)(1, "2026-10-16");
    asked.length = 0;
    render();
    const [effect, deps] = h.effects[0]!;
    expect(deps).toEqual([1]);
    effect();
    expect(asked).toEqual([DAY_STRIP_ID]);
    expect(scrolls.at(-1)).toBe(-28);
  });

  it("while the strip is shown, scroll padding covers header + strip, so focus is never hidden under them; gone when the page goes (A-N3)", () => {
    const props = new Map<string, string>();
    const observers: Array<{ observed: unknown[]; disconnected: boolean; fire: () => void }> = [];
    vi.stubGlobal("document", {
      documentElement: { style: { setProperty: (k: string, v: string) => props.set(k, v), removeProperty: (k: string) => props.delete(k) } },
      getElementById: (id: string) => (id === DAY_STRIP_ID ? strip : null),
    });
    vi.stubGlobal(
      "ResizeObserver",
      class {
        o = { observed: [] as unknown[], disconnected: false, fire: () => {} };
        constructor(callback: () => void) {
          this.o.fire = callback;
          observers.push(this.o);
        }
        observe(el: unknown) {
          this.o.observed.push(el);
          this.o.fire();
        }
        disconnect() {
          this.o.disconnected = true;
        }
      },
    );
    const strip = { offsetHeight: 76 };
    // The page wires it to its strip, keyed on whether the strip is there.
    render();
    const [effect, deps] = h.effects[1]!;
    expect(deps).toEqual([true]);
    const undo = (effect as () => () => void)();
    expect(observers[0]!.observed).toEqual([strip]);
    expect(props.get("scroll-padding-top")).toBe("calc(var(--header-height) + 76px)");
    // Larger text, a taller strip: re-measured.
    strip.offsetHeight = 92;
    observers[0]!.fire();
    expect(props.get("scroll-padding-top")).toBe("calc(var(--header-height) + 92px)");
    // Leaving the page takes it away.
    undo();
    expect(observers[0]!.disconnected).toBe(true);
    expect(props.has("scroll-padding-top")).toBe(false);
    // No baby, no strip: nothing set.
    h.baby = { activeBaby: null, isLoading: false };
    render();
    expect(h.effects[1]![1]).toEqual([false]);
    expect(h.effects[1]![0]()).toBeUndefined();
    expect(padScrollForStrip(null)()).toBeUndefined();
    expect(props.size).toBe(0);
  });

  it("no Today button on today, another day this week, or another week (ledger 1045)", () => {
    for (const date of [null, "2026-10-16", "2026-10-21", "2026-10-07"]) {
      h.search = new URLSearchParams(date ? { date } : {});
      const tree = render();
      expect(byText(tree, "Today"), String(date)).toBeUndefined();
      expect(findAll(tree, (el) => text(el.props.children).trim() === "Today"), String(date)).toEqual([]);
      // The week row is the arrows and the label only.
      const row = findAll(tree, (el) => el.props.className === "-mb-1 flex items-center")[0]!;
      expect(buttons(row).map((el) => el.props["aria-label"]), String(date)).toEqual(["Previous week", "Next week"]);
    }
  });

  it("another week: asks for that week, today is not outlined, and the arrows move by ?date= (none when they land on today)", () => {
    h.search = new URLSearchParams({ date: "2026-10-21" });
    h.plan = { data: week("2026-10-18", []), isLoading: false, isError: false, isFetching: false };
    const tree = render();
    expect(h.planArgs).toEqual([["baby-1", "2026-10-18", "2026-10-24"]]);
    expect(dayButtons(tree).map((day) => day.props["aria-pressed"])).toEqual([false, false, false, true, false, false, false]);
    expect(dayButtons(tree).some((day) => day.props["aria-current"])).toBe(false);
    click(byLabel(tree, "Next week"));
    click(byLabel(tree, "Previous week"));
    expect(h.setSearch).toEqual([
      [{ date: "2026-10-25" }, { replace: true }],
      [{}, { replace: true }],
    ]);
  });

  it("a week across months, or years, is labelled with both", () => {
    h.plan = { data: undefined, isLoading: true, isError: false, isFetching: true };
    h.search = new URLSearchParams({ date: "2026-09-30" });
    expect(text(findAll(render(), (el) => el.props["aria-live"] === "polite")[0])).toBe("Sep 27 – Oct 3");
    h.search = new URLSearchParams({ date: "2026-12-31" });
    expect(text(findAll(render(), (el) => el.props["aria-live"] === "polite")[0])).toBe("Dec 27 – Jan 2");
  });

  it("a Sunday opens its week and a Saturday closes it (969)", () => {
    h.plan = { data: undefined, isLoading: true, isError: false, isFetching: true };
    for (const [date, from, to, at] of [
      ["2026-10-18", "2026-10-18", "2026-10-24", 0],
      ["2026-10-17", "2026-10-11", "2026-10-17", 6],
    ] as const) {
      h.search = new URLSearchParams({ date });
      h.planArgs.length = 0;
      const pressed = dayButtons(render()).map((day) => day.props["aria-pressed"]);
      expect(h.planArgs, date).toEqual([["baby-1", from, to]]);
      expect(pressed.indexOf(true), date).toBe(at);
    }
  });

  it("a ?date= that is no real day falls back to today", () => {
    for (const bad of ["2026-02-30", "soon", ""]) {
      h.search = new URLSearchParams({ date: bad });
      h.planArgs.length = 0;
      render();
      expect(h.planArgs, bad).toEqual([["baby-1", "2026-10-11", "2026-10-17"]]);
    }
  });

  it("ends the day with + Add a meal, which opens Plan a meal for a new meal on that day", () => {
    h.search = new URLSearchParams({ date: "2026-10-16" });
    const link = findAll(render(), (el) => "to" in el.props && text(el.props.children) === "+ Add a meal")[0]!;
    expect(link.props.to).toBe("/plan/2026-10-16/new");
  });

  it("⋮ Copy to… opens the Copy sheet on that meal; a Copy shows its first day and Copied to {n} meals until another day", () => {
    let tree = render();
    expect(findAll(tree, (el) => el.type === CopySheet)[0]!.props.meal).toBeNull();
    const cards = findAll(tree, (el) => el.type === PlanMealCard);
    (cards[0]!.props.onCopy as () => void)();
    tree = render();
    const sheet = findAll(tree, (el) => el.type === CopySheet)[0]!;
    expect(sheet.props).toMatchObject({ babyId: "baby-1", date: "2026-10-14", today: "2026-10-14" });
    expect((sheet.props.meal as { name: string }).name).toBe("Breakfast");
    // Nothing copied yet: the live region is there, empty.
    const status = () => findAll(render(), (el) => el.props.role === "status")[0]!;
    expect(text(status())).toBe("");

    (sheet.props.onCopied as (filled: number, date: string) => void)(2, "2026-10-16");
    expect(h.setSearch).toEqual([[{ date: "2026-10-16" }, { replace: true }]]);
    expect(findAll(render(), (el) => el.type === CopySheet)[0]!.props.meal).toBeNull();
    expect(text(status())).toBe("Copied to 2 meals");
    click(byLabel(render(), "Next week"));
    expect(text(status())).toBe("");

    // Closing without copying changes nothing else.
    (cards[1]!.props.onCopy as () => void)();
    (findAll(render(), (el) => el.type === CopySheet)[0]!.props.onClose as () => void)();
    expect(findAll(render(), (el) => el.type === CopySheet)[0]!.props.meal).toBeNull();
  });

  it("Daily meals is the header's link to its own page, there before the plan loads (ledger 924)", () => {
    h.plan = { data: undefined, isLoading: true, isError: false, isFetching: true };
    const tree = render();
    expect(dailyMeals(tree).type).toBe(Link);
    expect(dailyMeals(tree).props.to).toBe("/plan/daily-meals");
    expect(text(dailyMeals(tree).props.children)).toBe("Daily meals");
    expect(dailyMeals(tree).props.className).toBe(PLAN_PILL);
    expect(findAll(tree, (el) => el.type === SkeletonList)).toHaveLength(1);
  });

  it("the week row's Grocery list pill opens the list; under 360px wide only the cart shows, the name kept for screen readers (ledger 1171)", () => {
    h.plan = { data: undefined, isLoading: true, isError: false, isFetching: true };
    const tree = render();
    // On the week row, beside the week arrows.
    const weekRow = findAll(tree, (el) => Array.isArray(el.props.children) && el.props.children.some((child: El | null) => child?.props?.to === "/plan/grocery"))[0]!;
    expect(byLabel(weekRow, "Next week")).toBeDefined();
    const pill = findAll(weekRow.props.children, (el) => el.type === Link)[0]!;
    expect(pill.props.to).toBe("/plan/grocery");
    expect(pill.props.className).toBe(`${PLAN_PILL} ml-auto`);
    const name = findAll(pill.props.children, (el) => el.type === "span")[0]!;
    expect([text(name.props.children), name.props.className]).toEqual(["Grocery list", "max-[360px]:sr-only"]);
    expect(text(pill.props.children)).toBe("Grocery list");
    // Ledger 1177g: the cart icon comes first and always shows (no sr-only class), hidden from screen readers.
    const [icon] = pill.props.children as El[];
    const svg = (icon!.type as (props: object) => El)({});
    expect([svg.type, svg.props["aria-hidden"], svg.props.className]).toEqual(["svg", "true", undefined]);
    expect(findAll(svg, (el) => el.type === "circle")).toHaveLength(2); // the cart's two wheels
    // No pill without a baby (the whole week row waits for one).
    h.baby = { activeBaby: null, isLoading: false };
    expect(findAll(render(), (el) => el.props.to === "/plan/grocery")).toEqual([]);
  });

  it("says so when the plan can't load, and asks for a baby first when there is none", () => {
    h.plan = { data: undefined, isLoading: false, isError: true, isFetching: false };
    expect(text(render())).toContain("Couldn't load the plan.");
    h.baby = { activeBaby: null, isLoading: false };
    const tree = render();
    expect(findAll(tree, (el) => el.type === EmptyState)[0]!.props.title).toBe("Add a baby first");
    expect(dayButtons(tree)).toHaveLength(0);
  });
});

describe('the read-once ?copy= from Plan a meal\'s "Save & copy to…" (ledger 975)', () => {
  /** Effect [2]: the copy param's read (after 951's reveal and A-N3's padding). */
  const readCopy = () => h.effects[2]![0]();
  const sheetMeal = () => findAll(render(), (el) => el.type === CopySheet)[0]!.props.meal as { slotId: string; name: string } | null;

  it("opens the Copy sheet on the saved meal once the day is fresh, and drops the param from the URL", () => {
    h.search = new URLSearchParams({ date: "2026-10-13", copy: id(1) });
    // The save refetches the plan: nothing happens while it loads.
    h.plan = { ...h.plan, isFetching: true };
    render();
    readCopy();
    expect(h.setSearch).toEqual([]);
    expect(sheetMeal()).toBeNull();

    h.plan = { ...h.plan, isFetching: false };
    render();
    readCopy();
    expect(sheetMeal()).toMatchObject({ slotId: id(1), name: "Breakfast" });
    // Same day, param gone (replace): a reload or Back shows just the day.
    expect(h.setSearch).toEqual([[{ date: "2026-10-13" }, { replace: true }]]);
    const sheet = findAll(render(), (el) => el.type === CopySheet)[0]!;
    expect(sheet.props).toMatchObject({ date: "2026-10-13", today: "2026-10-14" });
    // Closing it leaves the day as after Save.
    (sheet.props.onClose as () => void)();
    expect(sheetMeal()).toBeNull();
  });

  it("today's URL drops to no params; a meal not found, or with nothing planned, just shows the day", () => {
    h.search = new URLSearchParams({ copy: id(99) });
    render();
    readCopy();
    expect(sheetMeal()).toBeNull();
    expect(h.setSearch).toEqual([[{}, { replace: true }]]);

    h.setSearch.length = 0;
    h.search = new URLSearchParams({ date: "2026-10-16", copy: id(1) });
    render();
    readCopy();
    expect(sheetMeal()).toBeNull();
    expect(h.setSearch).toEqual([[{ date: "2026-10-16" }, { replace: true }]]);
  });

  it("without the param nothing opens and the URL is left alone", () => {
    render();
    readCopy();
    expect(sheetMeal()).toBeNull();
    expect(h.setSearch).toEqual([]);
  });
});
