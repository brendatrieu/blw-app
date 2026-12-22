// Ledger 1188: the store behind Back's filters and search. Node env: the hook
// is called as a plain function, one state slot, its effect run by hand.
import { beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ state: [] as unknown[], key: "" }));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useState: (init: () => unknown) => {
    if (h.state.length === 0) h.state.push(init());
    return [h.state[0], (value: unknown) => void (h.state[0] = value)];
  },
  useEffect: (effect: () => void) => effect(),
}));
vi.mock("react-router-dom", () => ({ useLocation: () => ({ key: h.key }) }));

import { clearEntryState, useEntryState } from "./entryState.js";

const render = (name = "q", initial: unknown = "") => useEntryState(name, initial);
/** A route change that mounts the page afresh on entry `key`. */
const mount = (key: string, name?: string, initial?: unknown) => {
  Object.assign(h, { state: [], key });
  return render(name, initial)[0];
};
const set = (value: unknown) => {
  render()[1](value);
  render();
};

beforeEach(clearEntryState);

it("gives each history entry its own state back, and a new one the initial", () => {
  mount("a");
  set("egg");
  expect(mount("b")).toBe("");
  set("oat");
  expect(mount("a")).toBe("egg");
  expect(mount("b")).toBe("oat");
  expect(mount("c")).toBe("");
});

it("keeps names apart, and a value cleared to undefined over the initial", () => {
  mount("a", "sort", "highest");
  set("egg"); // the "q" of the same entry
  expect(mount("a", "sort", "x")).toBe("highest");
  mount("d");
  set(undefined);
  expect(mount("d", "q", "preset")).toBeUndefined();
});

it("another entry on the same path keeps what is on screen, and Back to it finds that", () => {
  mount("a");
  set("egg");
  h.key = "a2"; // the tab tapped again: same page, still mounted
  expect(render()[0]).toBe("egg");
  expect(mount("a2")).toBe("egg");
});

it("forgets everything on clearEntryState (sign-out, account delete)", () => {
  mount("a");
  set("egg");
  clearEntryState();
  expect(mount("a")).toBe("");
});
