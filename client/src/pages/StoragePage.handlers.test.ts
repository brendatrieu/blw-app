// Ledger 1188: Storage's Active/History tab stays with the history entry, so
// Back lands (1181) in the list that was left. Idiom from
// FoodsPage.handlers.test.ts (a tiny `useState` store, no DOM).
import { expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ states: [] as unknown[], i: 0, key: "", asked: "" }));

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useState: (init: () => unknown) => {
    const i = h.i++;
    if (!(i in h.states)) h.states[i] = init();
    return [h.states[i], (value: unknown) => void (h.states[i] = value)];
  },
  useEffect: (effect: () => void) => effect(),
}));
vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useLocation: () => ({ key: h.key }),
}));
vi.mock("../features/storage/hooks.js", () => ({
  useStorageItems: (view: string) => {
    h.asked = view;
    return { data: { items: [] } };
  },
  useStorageStatusChange: () => ({ recentChange: null }),
}));
vi.mock("../features/babies/useActiveBaby.js", () => ({ useActiveBaby: () => ({}) }));

import { StoragePage } from "./StoragePage.js";

interface El {
  key: unknown;
  props: { children?: unknown; onClick: () => void };
}
const render = () => {
  h.i = 0;
  return StoragePage() as unknown as El;
};
/** A route change to `key`: the page mounts afresh (new state slots). */
const open = (key: string) => {
  Object.assign(h, { states: [], key });
  return render();
};
function find(node: unknown, key: string): El | undefined {
  if (Array.isArray(node)) return node.map((child) => find(child, key)).find(Boolean);
  if (!node || typeof node !== "object" || !("props" in node)) return undefined;
  const el = node as El;
  return el.key === key ? el : find(el.props.children, key);
}

it("Back to Storage opens the tab it was left on; a new entry opens Active", () => {
  find(open("storage-a"), "history")!.props.onClick();
  render();
  expect(h.asked).toBe("history");

  open("storage-b");
  expect(h.asked).toBe("active");
  open("storage-a");
  expect(h.asked).toBe("history");
});
