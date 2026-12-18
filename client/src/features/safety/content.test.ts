import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getGuide, getSafetyArticle, guideArticles, safetyArticles } from "./content.js";
import { Markdown } from "../../lib/markdown/Markdown.js";

const EXPECTED_SLUGS = [
  "gagging-vs-choking",
  "allergic-reaction-signs",
  "unsafe-foods",
  "honey-salt-sugar",
  "allergen-introduction",
  "iron-and-nutrition-basics",
  "storage-and-reheating",
  "infant-first-aid-reference",
  "tummy-changes-starting-solids",
];

describe("safety article manifest", () => {
  it("loads exactly the 9 expected articles", () => {
    expect(safetyArticles.map((article) => article.slug).sort()).toEqual([...EXPECTED_SLUGS].sort());
  });

  it("parses title/order/summary/body for every article", () => {
    for (const article of safetyArticles) {
      expect(article.title.length).toBeGreaterThan(0);
      expect(Number.isInteger(article.order)).toBe(true);
      expect(article.summary.length).toBeGreaterThan(0);
      expect(article.body.length).toBeGreaterThan(0);
    }
  });

  it("is sorted by frontmatter order, ascending", () => {
    const orders = safetyArticles.map((article) => article.order);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));
  });

  it("looks articles up by slug, and returns undefined for an unknown slug", () => {
    for (const slug of EXPECTED_SLUGS) {
      expect(getSafetyArticle(slug)?.slug).toBe(slug);
    }
    expect(getSafetyArticle("does-not-exist")).toBeUndefined();
  });

  it("renders every article's markdown body without throwing", () => {
    for (const article of safetyArticles) {
      const html = renderToString(
        createElement(MemoryRouter, null, createElement(Markdown, { content: article.body })),
      );
      expect(html.length).toBeGreaterThan(0);
    }
  });
});

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");

const EXPECTED_GUIDES = [
  "how-to-add-custom-food",
  "how-to-custom-recipe",
  "how-to-log-a-meal",
  "how-to-add-to-storage",
  "how-to-serve-from-storage",
  "how-to-plan-meals",
];

const IMAGE_RE = /!\[([^\]]*)\]\(([^)\s]+)\)/g;

describe("how-to guides (item 601)", () => {
  it("load as their own group, in order, apart from the safety articles", () => {
    expect(guideArticles.map((guide) => guide.slug)).toEqual(EXPECTED_GUIDES);
    for (const slug of EXPECTED_GUIDES) {
      expect(getGuide(slug)?.slug).toBe(slug);
      expect(getSafetyArticle(slug)).toBeUndefined();
    }
    expect(getGuide("gagging-vs-choking")).toBeUndefined();
  });

  it("stay out of the AI safety corpus, which is built from content/safety only", () => {
    const corpus = readFileSync(path.join(repoRoot, "server/src/ai/prompts/safety-corpus.ts"), "utf8");
    for (const guide of guideArticles) {
      expect(corpus).not.toContain(guide.slug);
      expect(corpus).not.toContain(guide.title);
    }
    const script = readFileSync(path.join(repoRoot, "server/scripts/build-safety-corpus.mjs"), "utf8");
    expect(script).toContain('"../../content/safety"');
    expect(script).not.toContain("content/guides");
  });

  it("each has 4-6 numbered steps, one screenshot per step, every image with alt text and a real file", () => {
    for (const guide of guideArticles) {
      const steps = guide.body.match(/^## \d+\. \S/gm) ?? [];
      expect(steps.length, guide.slug).toBeGreaterThanOrEqual(4);
      expect(steps.length, guide.slug).toBeLessThanOrEqual(6);
      const images = [...guide.body.matchAll(IMAGE_RE)];
      expect(images.length, guide.slug).toBe(steps.length);
      for (const [, alt = "", src = ""] of images) {
        expect(alt.trim().length, `${guide.slug}: ${src}`).toBeGreaterThan(10);
        expect(src, guide.slug).toMatch(/^\/guides\/[a-z0-9-]+\.webp$/);
        expect(existsSync(path.join(repoRoot, "client/public", src)), src).toBe(true);
      }
    }
  });

  // Item 732: owner-approved step text, word for word.
  it("add-to-storage steps 1, 2 and 4 and log-a-meal's stars step read exactly as approved", () => {
    const steps = (slug: string) => (getGuide(slug)?.body ?? "").split(/^## /m);
    const storage = steps("how-to-add-to-storage");
    expect(storage.find((s) => s.startsWith("1. "))).toContain(
      "\n\nPick what you're storing: a food or a recipe. Search and tap your pick, or several foods for a mixed container. If a food isn't in the list, the search offers to add it as a custom food.\n\n",
    );
    expect(storage.find((s) => s.startsWith("2. "))).toContain(
      "\n\nTap **Fridge**, **Freezer**, or **Counter**. **Prepared** defaults to the current time. If you made the batch earlier, tap it, scroll to the day and time, and tap **Done**.\n\n",
    );
    expect(storage.find((s) => s.startsWith("4. "))).toContain(
      "\n\nWhen complete, your item is listed on the **Storage** page with the servings left and when to use it by. To change it later, including which foods are in it, choose **Edit** from its **⋮** menu.\n\n",
    );
    expect(getGuide("how-to-add-to-storage")?.body).toContain("Use within 90d");
    const stars = steps("how-to-log-a-meal").find((s) => s.startsWith("2. ")) ?? "";
    // Ledger 902 put it between "Each item…" and the second-tap clear.
    expect(stars).toContain(" Tap one to five stars, five for a big hit. ");
  });

  // Items 735 and 763: owner-approved copy, word for word.
  it("log-a-meal and serve-from-storage read exactly as approved", () => {
    const steps = (slug: string) => (getGuide(slug)?.body ?? "").split(/^## /m).slice(1);
    const meal = steps("how-to-log-a-meal");
    // Ledger 962 (owner-approved 2026-11-08): the one plate page, steps in page
    // order (stars before When). 964: "its own rating", not "its own stars".
    // Ledger 992 (owner-approved 2026-11-18): the Add more custom-food row (961/984).
    expect(meal[0]).toContain(
      "\n\nTap **+ Add more**, search or browse, and tick everything your baby had. Then tap **Done**. Not in the list? Tap **Add '…' as a custom food** under the results.\n\n",
    );
    expect(meal[0]).toContain(
      '![Add more with "avo" typed in the search and Foods picked, and Avocado ticked.](/guides/meal-1-foods.webp)',
    );
    expect(meal[1]).toMatch(
      /^2\. Rate it with stars \(optional\)\n\nEach item on the plate has its own rating\. Tap one to five stars, five for a big hit\. Tap the same star again to clear it\.\n\n!\[/,
    );
    expect(meal[2]).toMatch(
      /^3\. Set the time\n\n\*\*When\*\* defaults to the current time\. If the meal was earlier, tap it, scroll to the day and time, and tap \*\*Done\*\*\.\n\n!\[/,
    );
    expect(meal[3]).toMatch(/^4\. Add a reaction or a note \(optional\)\n/);
    expect(meal[2]).toContain("](/guides/meal-3-when.webp)");
    // Ledger 962: the plate lists items in tick order, Avocado first; the alt follows it.
    expect(meal[1]).toContain("![On the plate, Avocado has five stars and Banana has three.](/guides/meal-2-stars.webp)");
    expect(meal[4]).toContain(
      "![Home's Food Log shows the new meal, today at 11:56 AM, with Avocado and Banana on one line.](/guides/meal-5-saved.webp)",
    );
    // Item 782: the step-3 alt stays "Sweet Potato and Lentils"; the shots were retaken in that pick order.
    expect(steps("how-to-custom-recipe")[2]).toContain(
      "![Sweet Potato and Lentils each have a quantity filled in, and olive oil is listed under Additional ingredients.](/guides/recipe-3-amounts.webp)",
    );
    const serve = steps("how-to-serve-from-storage");
    expect(serve[0]).toContain(
      "\n\nUse **−** and **+** to set how many servings your baby had. **When** defaults to the current time. If you served earlier, tap it, scroll to the day and time, and tap **Done**.\n\n",
    );
    expect(serve[0]).toContain(
      "![On the plate, Sweet Potato Lentil Patties from the Freezer, 8 of 8 left, has servings set to 1, and When below shows today at 11:59 AM.](/guides/serve-1-servings.webp)",
    );
    // Item 763: several items per serve (ledger 760) get their own step 2.
    expect(serve[1]).toBe(
      "2. Serve more than one item (optional)\n\nTap **+ Add more** to serve something else with it: another item from storage, or a fresh food or recipe that isn't in storage.\n\n![On the plate, Sweet Potato Lentil Patties and a Broccoli, Carrot container each have their own servings, and a fresh Banana is added.](/guides/serve-2-more.webp)\n\n",
    );
    expect(serve[2]).toMatch(
      /^3\. Rate it with stars \(optional\)\n\nEach item on the plate has its own rating, and each item within a container has its own rating\. Tap one to five stars, five for a big hit\. Tap the same star again to clear it\.\n\n!\[/,
    );
    expect(serve[2]).toContain(
      "![Sweet Potato Lentil Patties has four stars, and the Broccoli, Carrot container has a row of stars for each food.](/guides/serve-3-stars.webp)",
    );
    expect(serve[3]).toBe(
      '4. Add a reaction or a note (optional)\n\nUse **Reaction** only for signs like hives, vomiting, or a rash. Everything else goes in **Notes**.\n\n![Reaction (optional) is left empty, and Notes reads "Ate half, then played with the rest."](/guides/serve-4-notes.webp)\n\n',
    );
    // Item 786: serve Undo removed (785); deleting the meal reverses a serve; pre-780 shot and alt.
    // Ledger 902: Edit meal changes a kept container's servings (chair decision, SPEC §1.4.5).
    expect(serve[4]).toBe(
      '5. Tap Serve\n\nThe servings left go down, and the meal lands in your **Food Log** marked with a 📦. Served by mistake? Delete the meal from your **Food Log**, and the servings go back. Served a different amount? Edit the meal and change its servings.\n\n![The storage item now reads 7 of 8 servings left.](/guides/serve-5-served.webp)',
    );
    // Item 784 (owner kept the chair's wording): "Turn on", plus the edit/delete sentences.
    expect(meal[4]).toContain(
      "\n\nTap **Save**. The meal shows up in **Food Log** on Home, where you can edit or delete it later. Have leftovers? Turn on **Save leftovers to storage** first.\n\n",
    );
    expect(serve).toHaveLength(5);
  });

  // Ledger 1179: shellfish starts as minced shrimp in a soft food, never raw, whole, or in rounds.
  it("allergen-introduction keeps the shellfish starter form", () => {
    expect(getSafetyArticle("allergen-introduction")?.body).toContain(
      "- **Shellfish** — shrimp cooked until pink and opaque right through, minced very finely and stirred into a soft food your baby already eats; never raw, lightly cooked, whole, or cut into round slices\n",
    );
  });

  // Ledger 992 (owner-approved 2026-11-18, review doc rev 4465): the planner guide, word for word.
  // Ledger 1179h (owner 2026-12-17): step 4 reworded, "Up Next" in title case.
  // Ledger 1184d (owner 2026-12-18): step 4 leads with Up Next, its picture is
  // Home's Up Next card under a new file name (the phone's image cache keys on it).
  it("plan-meals reads exactly as approved", () => {
    const guide = getGuide("how-to-plan-meals");
    expect(guide?.title).toBe("How to plan meals");
    expect(guide?.summary).toBe("Plan meals for the days ahead, if you like, then serve them from the plan.");
    const [intro = "", ...steps] = (guide?.body ?? "").split(/^## /m);
    expect(intro.trim()).toBe(
      "Planning is optional. Plan one meal, a whole week, or nothing, and log meals as usual whenever you like. A plan never logs itself: a meal counts once you serve it.",
    );
    const text = steps.map((step) => step.replace(/\n\n!\[[^\]]*\]\([^)]*\)\s*$/, ""));
    expect(text).toEqual([
      "1. Pick a day\n\nTap a day in the week strip. The arrows change the week.",
      "2. Plan a meal\n\nTap a meal to plan it, or **+ Add a meal** for another. Tap **+ Add more** to fill the plate, then tap **Save**.",
      "3. Copy it to other days (optional)\n\nTap **Save & copy to…**, or **Copy to…** in a planned meal's ⋮ menu. Pick the days, then tap **Copy**.",
      "4. Serve it\n\nWhen it's time to eat, tap **Serve** in **Up Next** on Home, or on the meal in the Meal Plan.",
      "5. Set your daily meals (optional)\n\nTap **Daily meals** at the top to pick the meals each new day starts with, then tap **Save**.",
    ]);
    expect([...(guide?.body ?? "").matchAll(IMAGE_RE)].map((m) => m[2])).toEqual([
      "/guides/plan-1-day.webp",
      "/guides/plan-2-meal.webp",
      "/guides/plan-3-copy.webp",
      "/guides/plan-4-upnext.webp",
      "/guides/plan-5-daily.webp",
    ]);
    expect(guide?.body).toContain(
      "![Up Next on Home shows Lunch at 12:00 PM, with arrows to the day's other meals: Sweet Potato Lentil Patties from the Freezer, 8 of 8 left, and Avocado, with a wide Serve button below.](/guides/plan-4-upnext.webp)",
    );
  });

  // Item 735 audit: every step whose action can be skipped says "(optional)".
  // The rest are required by their forms (or, like allergens, must be asked).
  it("marks exactly the skippable steps (optional)", () => {
    const optional = guideArticles.flatMap((guide) =>
      [...guide.body.matchAll(/^## \d+\. (.+ \(optional\))$/gm)].map((m) => `${guide.slug}: ${m[1]}`),
    );
    expect(optional).toEqual([
      "how-to-custom-recipe: Add amounts and extras (optional)",
      "how-to-custom-recipe: Write the steps (optional)",
      "how-to-log-a-meal: Rate it with stars (optional)",
      "how-to-log-a-meal: Add a reaction or a note (optional)",
      "how-to-add-to-storage: Add amounts (optional)",
      "how-to-serve-from-storage: Serve more than one item (optional)",
      "how-to-serve-from-storage: Rate it with stars (optional)",
      "how-to-serve-from-storage: Add a reaction or a note (optional)",
      "how-to-plan-meals: Copy it to other days (optional)",
      "how-to-plan-meals: Set your daily meals (optional)",
    ]);
  });

  // Item 725: a guide is opened from the form it explains (its HowToLink) or
  // from More, so none of them says where to start. Step 1 is the form's own
  // first field, and the three "open the form" screenshots are gone.
  it("start at the form's first field, never at how to reach the form", () => {
    expect(guideArticles.map((guide) => guide.body.match(/^## 1\. (.+)$/m)?.[1])).toEqual([
      "Name it",
      "Name it and pick an age",
      "Add what your baby had",
      "Choose what you're storing",
      "Set the servings and time",
      "Pick a day",
    ]);
    for (const guide of guideArticles) {
      expect(guide.body, guide.slug).not.toMatch(/On \*\*Home\*\*|in the bottom bar/);
      for (const retired of ["meal-1-open", "serve-1-menu", "recipe-1-add"]) {
        expect(guide.body).not.toContain(retired);
        expect(existsSync(path.join(repoRoot, `client/public/guides/${retired}.webp`)), retired).toBe(false);
      }
    }
  });

  it("image file numbers match their step numbers", () => {
    for (const guide of guideArticles) {
      for (const section of guide.body.split(/^## /m).slice(1)) {
        const step = section.match(/^(\d+)\. /)?.[1];
        const src = section.match(/\]\(\/guides\/[a-z]+-(\d+)-/)?.[1];
        expect(src, `${guide.slug} step ${step}`).toBe(step);
      }
    }
  });

  // Item 731: Add to storage no longer offers Free-form, so no guide does.
  it("no guide mentions Free-form", () => {
    for (const guide of guideArticles) expect(guide.body, guide.slug).not.toContain("Free-form");
  });

  it("renders every screenshot as an <img> with its alt text", () => {
    for (const guide of guideArticles) {
      const html = renderToString(createElement(MemoryRouter, null, createElement(Markdown, { content: guide.body })));
      const images = [...guide.body.matchAll(IMAGE_RE)];
      expect(html.match(/<img /g)?.length, guide.slug).toBe(images.length);
      expect(html).toContain(`src="${images[0]?.[2]}"`);
      expect(html).toContain('alt="');
    }
  });
});

describe("Markdown images", () => {
  const render = (content: string) =>
    renderToString(createElement(MemoryRouter, null, createElement(Markdown, { content })));

  it("renders a same-origin image that has alt text, eagerly (so one view caches it for offline)", () => {
    const html = render("![A screenshot of the form](/guides/x.webp)");
    expect(html).toContain('src="/guides/x.webp"');
    expect(html).toContain('alt="A screenshot of the form"');
    expect(html).toContain('loading="eager"');
    // Ledger 1177f: a visible 1px edge in the divider colour, light and dark.
    expect(html).toMatch(/<img [^>]*class="[^"]*\bborder border-\[var\(--color-divider\)\]/);
  });

  it("renders nothing for an image without alt text, or from another origin", () => {
    expect(render("![](/guides/x.webp)")).not.toContain("<img");
    expect(render("![Remote](https://example.com/x.png)")).not.toContain("<img");
    expect(render("![Protocol-relative](//example.com/x.png)")).not.toContain("<img");
  });
});

// Item 736: a step heading's trailing "(optional)" gets the forms' quiet treatment.
describe("Markdown step headings", () => {
  const render = (content: string) =>
    renderToString(createElement(MemoryRouter, null, createElement(Markdown, { content })));

  it("mutes a trailing (optional) and leaves other headings as plain text", () => {
    expect(render("## 3. Add amounts (optional)")).toContain(
      '<h2 class="font-h2 mt-2 text-[var(--color-text)]">3. Add amounts<!-- --> <span class="font-normal text-[var(--color-text-muted)]">(optional)</span></h2>',
    );
    expect(render("## 1. Name it")).toContain('<h2 class="font-h2 mt-2 text-[var(--color-text)]">1. Name it</h2>');
  });

  it("does so in every guide: one quiet suffix per (optional) step", () => {
    for (const guide of guideArticles) {
      const html = render(guide.body);
      const marked = guide.body.match(/^## .+\(optional\)$/gm)?.length ?? 0;
      expect(html.match(/<\/span><\/h2>/g)?.length ?? 0, guide.slug).toBe(marked);
      expect(html, guide.slug).not.toMatch(/ \(optional\)<\/h2>/);
    }
  });
});

// Item 741: a bold UI name ending in "(optional)" in guide prose gets the same
// quiet suffix; other bold text is untouched.
describe("Markdown bold (optional)", () => {
  const render = (content: string) =>
    renderToString(createElement(MemoryRouter, null, createElement(Markdown, { content })));

  it("mutes the suffix of a bold UI name and leaves other bold text alone", () => {
    expect(render("Add it in **Notes (optional)**, then tap **Save**.")).toContain(
      '<strong class="font-medium text-[var(--color-text)]">Notes<!-- --> <span class="font-normal text-[var(--color-text-muted)]">(optional)</span></strong>, then tap <strong class="font-medium text-[var(--color-text)]">Save</strong>.',
    );
  });

  it("does so in every guide: one quiet suffix per bold (optional) name", () => {
    let total = 0;
    for (const guide of guideArticles) {
      const html = render(guide.body);
      const marked = guide.body.match(/\*\*[^*]+\(optional\)\*\*/g)?.length ?? 0;
      total += marked;
      expect(html.match(/\(optional\)<\/span><\/strong>/g)?.length ?? 0, guide.slug).toBe(marked);
      expect(html, guide.slug).not.toMatch(/ \(optional\)<\/strong>/);
    }
    expect(total).toBe(2); // Emoji, Notes (Recipes went with the old Log meal form, ledger 902)
  });
});

// Item 727: each guide screenshot has a -dark twin, and the renderer shows the
// one matching the app's resolved theme (in-app data-theme first, else the OS).
describe("dark guide screenshots", () => {
  const render = (content: string) =>
    renderToString(createElement(MemoryRouter, null, createElement(Markdown, { content })));
  // Pixel size from the WebP header: VP8X stores width-1/height-1 as 24-bit LE
  // at bytes 24/27; a simple lossy VP8 file stores 14-bit sizes at 26/28.
  const size = (file: string) => {
    const b = readFileSync(file);
    const chunk = b.toString("ascii", 12, 16);
    if (chunk === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
    expect(chunk, file).toBe("VP8 ");
    return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  };

  afterEach(() => vi.unstubAllGlobals());

  it("every guide image has a <name>-dark.webp twin with the same pixel size, and the MDX names only the light file", () => {
    for (const guide of guideArticles) {
      expect(guide.body, guide.slug).not.toContain("-dark.webp");
      for (const [, , src = ""] of guide.body.matchAll(IMAGE_RE)) {
        const light = path.join(repoRoot, "client/public", src);
        const dark = light.replace(/\.webp$/, "-dark.webp");
        expect(existsSync(dark), dark).toBe(true);
        expect(size(dark), src).toEqual(size(light));
      }
    }
  });

  // Ledger 962: the plate-page shots were retaken on new crops (light and dark
  // the same size); recipe-5-saved kept its crop, located against the old
  // light image, for 953's calendar button. Ledger 980 retook serve-1..3
  // (every container row now has ×, so its stepper wraps under the title);
  // ledger 985 again (× back on the title's line, the stepper under the name).
  it("keeps the 962 retakes at their shot size", () => {
    const expected: Record<string, number[]> = {
      "meal-2-stars": [780, 478],
      // Ledger 1150c: Home's Food log with the new meal, retaken in 1148.
      "meal-5-saved": [780, 290],
      "meal-3-when": [780, 1074],
      "serve-3-stars": [780, 840],
      "serve-4-notes": [780, 470],
      // Ledger 1148: retaken on today's app; recipe-5-saved keeps its framing
      // (header to Edit/Delete) and grew for 1094's Start cooking button.
      "recipe-5-saved": [780, 1546],
      // Ledger 999/1000/1001: retaken at their earlier sizes (the clear ×,
      // the day markers; plan-1-day's top moved below the How-to underline).
      // Ledger 1046: plan-1-day retaken without the Today pill, same size.
      "meal-1-foods": [780, 558],
      "recipe-2-ingredients": [780, 446],
      "storage-1-what": [780, 450],
      "plan-1-day": [780, 1006],
      "plan-3-copy": [780, 1382],
      // Ledger 1184d: Home's Up Next card, its top -4 to its bottom +4.
      "plan-4-upnext": [780, 500],
    };
    for (const [name, dims] of Object.entries(expected)) {
      for (const file of [`${name}.webp`, `${name}-dark.webp`]) {
        expect(size(path.join(repoRoot, "client/public/guides", file)), file).toEqual(dims);
      }
    }
  });

  it("follows the OS through a <source> media query when the app is on System", () => {
    const html = render("![A screenshot of the form](/guides/x-1-y.webp)");
    expect(html).toContain(
      '<picture class="block"><source srcSet="/guides/x-1-y-dark.webp" media="(prefers-color-scheme: dark)"/><source srcSet="/guides/x-1-y.webp"/><img src="/guides/x-1-y.webp"',
    );
    expect(html.match(/<img /g)).toHaveLength(1);
  });

  it("follows the in-app override, and the <img> src is already the matching file (one download, no flash)", () => {
    for (const [theme, media, src] of [
      ["dark", "all", "/guides/x-1-y-dark.webp"],
      ["light", "not all", "/guides/x-1-y.webp"],
    ] as const) {
      vi.stubGlobal("document", { documentElement: { getAttribute: (name: string) => (name === "data-theme" ? theme : null) } });
      vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "all" }));
      const html = render("![A screenshot of the form](/guides/x-1-y.webp)");
      expect(html, theme).toContain(`<source srcSet="/guides/x-1-y-dark.webp" media="${media}"/>`);
      expect(html, theme).toContain(`<img src="${src}"`);
    }
  });

  it("resolves the OS preference for the <img> src on System", () => {
    vi.stubGlobal("document", { documentElement: { getAttribute: () => null } });
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(prefers-color-scheme: dark)" }));
    expect(render("![A screenshot of the form](/guides/x-1-y.webp)")).toContain('<img src="/guides/x-1-y-dark.webp"');
  });

  it("leaves other images alone (no twin is assumed outside /guides/*.webp)", () => {
    const html = render("![A diagram](/images/x.png)");
    expect(html).not.toContain("<picture");
    expect(html).toContain('src="/images/x.png"');
  });

  it("precaches no images: both variants reach the offline cache only when viewed", () => {
    const config = readFileSync(path.join(repoRoot, "client/vite.config.ts"), "utf8");
    expect(config).not.toMatch(/globPatterns|webp/);
    // Revalidating, so a retaken picture under the same URL reaches phones (ledger 1063).
    expect(config).toMatch(
      /request\.destination === "image",\s*handler: "StaleWhileRevalidate",\s*options: \{\s*cacheName: "image-cache",\s*expiration: \{\s*maxEntries: 200,/,
    );
  });
});
