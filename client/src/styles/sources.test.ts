// Ledger 1185a (1160e): Tailwind scans the client's files for class names, so
// a class that only a test string names (App.scroll.test.ts's -top-1/-top-2,
// contrast.test.ts's shadow-md, ~20 in all) shipped as unused CSS. The CSS
// entry tells Tailwind to skip every test file; the built CSS lost exactly
// the test-only utilities (2.7 kB) and the JS stayed byte-identical.
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./index.css", import.meta.url), "utf8");
const src = new URL("../", import.meta.url);

describe("Tailwind sources (ledger 1185a)", () => {
  it("the CSS entry excludes test files from Tailwind's scan, right after the import", () => {
    expect(css.split("\n").filter((line) => line.startsWith("@source"))).toEqual(['@source not "../**/*.test.{ts,tsx}";']);
    expect(css.indexOf('@source not "../**/*.test.{ts,tsx}";')).toBeGreaterThan(css.indexOf('@import "tailwindcss";'));
  });

  it("every test-like file under src/ is a *.test.ts or *.test.tsx, so that glob covers them all", () => {
    const testLike = (readdirSync(src, { recursive: true }) as string[]).filter((path) => /\.(test|spec)\./.test(path));
    expect(testLike.length).toBeGreaterThan(100);
    expect(testLike.filter((path) => !/\.test\.tsx?$/.test(path))).toEqual([]);
  });
});
