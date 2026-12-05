// Ledger 1171: grocery ticks on this phone, one storage entry per baby.
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadTicks, saveTicks } from "./ticks.js";

function memoryStorage() {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("grocery ticks storage", () => {
  it("round-trips each baby's ticks under its own key; saving none removes the entry", () => {
    const storage = memoryStorage();
    vi.stubGlobal("localStorage", storage);
    saveTicks("baby-1", { a: 1 });
    saveTicks("baby-2", { b: 2 });
    expect([loadTicks("baby-1"), loadTicks("baby-2"), loadTicks("baby-3")]).toEqual([{ a: 1 }, { b: 2 }, {}]);
    saveTicks("baby-1", {});
    expect([...storage.items.keys()]).toEqual(["blw-grocery-ticks:baby-2"]);
  });

  it("junk or blocked storage reads as no ticks, and a blocked save does not throw", () => {
    const storage = memoryStorage();
    vi.stubGlobal("localStorage", storage);
    for (const junk of ["not json", "[1,2]", "null", "7"]) {
      storage.items.set("blw-grocery-ticks:baby-1", junk);
      expect(loadTicks("baby-1")).toEqual({});
    }
    storage.items.set("blw-grocery-ticks:baby-1", JSON.stringify({ a: 1, b: "x" }));
    expect(loadTicks("baby-1")).toEqual({ a: 1 });
    const blocked = () => {
      throw new Error("SecurityError");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked, removeItem: blocked });
    expect(loadTicks("baby-1")).toEqual({});
    expect(() => saveTicks("baby-1", { a: 1 })).not.toThrow();
  });
});
