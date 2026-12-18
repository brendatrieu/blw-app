// Ledger 1182: a dashed outline sits straight on the page glow, so a solid
// tone (--color-border) vanished where the glow matched it (the middle of
// Log meal's "+ Add more" in dark: 1.00:1 there, ~1.15:1 at the ends).
// The translucent --color-divider lifts whatever ground is under it by the
// same step, so the dash reads evenly (measured 1.49-1.57:1 dark, 1.27-1.31:1
// light, every spot, every dashed box).
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const root = new URL("../", import.meta.url);
const dashed = (readdirSync(root, { recursive: true }) as string[])
  .filter((path) => /\.tsx?$/.test(path) && !/\.test\.tsx?$/.test(path))
  .flatMap((path) =>
    (readFileSync(new URL(path, root), "utf8").match(/"[^"\n]*\b(?:border|outline)-(?:dashed|dotted)\b[^"\n]*"/g) ?? []).map(
      (classes) => ({ path: path.replaceAll("\\", "/"), classes }),
    ),
  );

describe("dashed outlines (ledger 1182)", () => {
  it("finds every dashed outline: the three add buttons and the symptom note", () => {
    expect(dashed.map(({ path }) => path).sort()).toEqual([
      "features/plan/DailyMealsPage.tsx",
      "features/plan/PlanPage.tsx",
      "features/plate/PlateScreen.tsx",
      "features/symptom/components/CandidateCard.tsx",
    ]);
  });

  it("each one draws its dashes in --color-divider, never the solid --color-border", () => {
    for (const { path, classes } of dashed) {
      expect(classes, path).toContain("border-[var(--color-divider)]");
      expect(classes, path).not.toContain("--color-border");
    }
  });

  it("--color-divider stays a translucent overlay in light and both dark blocks", () => {
    const css = readFileSync(new URL("./index.css", import.meta.url), "utf8");
    const values = [...css.matchAll(/--color-divider:\s*([^;]+);/g)].map((m) => m[1]);
    expect(values).toHaveLength(3);
    for (const value of values) expect(value).toMatch(/^rgba\(\d+, \d+, \d+, 0?\.\d+\)$/);
  });
});
