import { describe, expect, it } from "vitest";
import {
  ALLERGEN_ESTABLISHED_SERVINGS,
  ALLERGEN_MAINTENANCE_DAYS,
  allergenDueAt,
  allergenReactionPauses,
  deriveAllergenStatus,
  markAllergenEstablishedInputSchema,
  mealChangedCopy,
  mealIfMatch,
  mealItemSchema,
  parseMealIfMatch,
  unionAllergenStatus,
} from "./tracking.js";

// Ledger 1160d: the meal version Edit meal's Save names in `If-Match`.
describe("mealIfMatch / parseMealIfMatch", () => {
  it("round-trips a version as one strong entity tag", () => {
    expect(mealIfMatch(3)).toBe('"3"');
    expect(parseMealIfMatch(mealIfMatch(3))).toBe(3);
    expect(parseMealIfMatch(mealIfMatch(2147483647))).toBe(2147483647);
    expect(parseMealIfMatch(' "12" ')).toBe(12);
  });

  it("reads no header, or `*`, as no check", () => {
    expect(parseMealIfMatch(undefined)).toBeUndefined();
    expect(parseMealIfMatch("*")).toBeUndefined();
  });

  it("refuses anything that is not one strong \"<n>\" a Postgres integer holds", () => {
    for (const bad of ["3", 'W/"3"', '"0"', '"-1"', '"03"', '"1.5"', '"1", "2"', '"2147483648"', '"99999999999"', "", '""']) {
      expect(parseMealIfMatch(bad), bad).toBeNull();
    }
    expect(parseMealIfMatch(['"1"', '"2"'])).toBeNull();
  });
});

describe("mealChangedCopy", () => {
  const meal = { id: "00000000-0000-4000-8000-000000000001", babyId: "00000000-0000-4000-8000-000000000002", servedAt: "2026-11-24T10:00:00.000Z", reactionNote: null, notes: null, recipeId: null, recipeTitle: null, foods: [], version: 2 };
  it("hands on the meal a meal_changed refusal carries, as sent", () => {
    const body = { error: "meal_changed", message: "x", meal };
    expect(mealChangedCopy(body)).toBe(meal);
  });
  it("is undefined for an older server's refusal, another error, or a malformed meal", () => {
    expect(mealChangedCopy({ error: "meal_changed", message: "x" })).toBeUndefined();
    expect(mealChangedCopy({ error: "conflict", meal })).toBeUndefined();
    expect(mealChangedCopy({ error: "meal_changed", meal: { id: "nope" } })).toBeUndefined();
    expect(mealChangedCopy(undefined)).toBeUndefined();
  });
});

describe("mealItemSchema version", () => {
  const meal = { id: "00000000-0000-4000-8000-000000000001", babyId: "00000000-0000-4000-8000-000000000002", servedAt: "2026-11-24T10:00:00.000Z", reactionNote: null, notes: null, recipeId: null, recipeTitle: null, foods: [] };
  it("is optional, so an older server's answer still parses", () => {
    expect(mealItemSchema.safeParse(meal).success).toBe(true);
    expect(mealItemSchema.parse({ ...meal, version: 4 }).version).toBe(4);
    expect(mealItemSchema.safeParse({ ...meal, version: 0 }).success).toBe(false);
  });
});

// The full precedence table for the derived-ladder/manual-override union, in
// one place. The route (server/src/routes/meals.ts) and the AI baby-profile
// summary (server/src/ai/tools.ts) both call this function, so pinning it
// here pins both: any change to who wins fails right at the rule.
describe("unionAllergenStatus", () => {
  it("leaves every derived status alone when there is no override", () => {
    expect(unionAllergenStatus(0, false)).toEqual({ status: "not_started", overridden: false });
    expect(unionAllergenStatus(1, false)).toEqual({ status: "started", overridden: false });
    expect(unionAllergenStatus(2, false)).toEqual({ status: "started", overridden: false });
    expect(unionAllergenStatus(3, false)).toEqual({ status: "established", overridden: false });
    expect(unionAllergenStatus(9, false)).toEqual({ status: "established", overridden: false });
  });

  it("promotes to established — and flags it — when only the override says so", () => {
    expect(unionAllergenStatus(0, true)).toEqual({ status: "established", overridden: true });
    expect(unionAllergenStatus(1, true)).toEqual({ status: "established", overridden: true });
    expect(unionAllergenStatus(2, true)).toEqual({ status: "established", overridden: true });
  });

  it("lets real exposures win: a stray override on derived-established is not flagged", () => {
    expect(unionAllergenStatus(3, true)).toEqual({ status: "established", overridden: false });
    expect(unionAllergenStatus(50, true)).toEqual({ status: "established", overridden: false });
  });

  it("never downgrades what the meal log derived", () => {
    for (const exposures of [0, 1, 2, 3, 4, 10]) {
      for (const hasOverride of [false, true]) {
        const derived = deriveAllergenStatus(exposures);
        const { status } = unionAllergenStatus(exposures, hasOverride);
        const rank = { not_started: 0, started: 1, established: 2 } as const;
        expect(rank[status]).toBeGreaterThanOrEqual(rank[derived]);
      }
    }
  });

  it("only ever flags `overridden` on an established row", () => {
    for (const exposures of [0, 1, 2, 3, 10]) {
      for (const hasOverride of [false, true]) {
        const { status, overridden } = unionAllergenStatus(exposures, hasOverride);
        if (overridden) expect(status).toBe("established");
      }
    }
  });
});

// The whole "established after 3 servings without a reaction" rule (item
// 368), as a table. `loadAllergenProgress` feeds these two functions the
// counts straight off the meal log and reports what they say, so every row
// here is a row a parent can actually see on the ladder.
describe("deriveAllergenStatus with the reaction pause", () => {
  const REACTION = "2026-09-01T09:00:00.000Z";

  /** What the server does with one allergen's meal-log facts, in one line. */
  function ladder(exposures: number, cleanExposures: number, reactionNotedAt: string | null, hasOverride = false) {
    return unionAllergenStatus(exposures, hasOverride, allergenReactionPauses(reactionNotedAt, cleanExposures));
  }

  it("counts exactly as it always did when nothing reacted", () => {
    expect(ALLERGEN_ESTABLISHED_SERVINGS).toBe(3);
    expect(deriveAllergenStatus(0)).toBe("not_started");
    expect(deriveAllergenStatus(1)).toBe("started");
    expect(deriveAllergenStatus(2)).toBe("started");
    expect(deriveAllergenStatus(3)).toBe("established");
    expect(deriveAllergenStatus(9)).toBe("established");
  });

  it("keeps a row started when a reaction is pausing it, however many servings are behind it", () => {
    expect(deriveAllergenStatus(1, true)).toBe("started");
    expect(deriveAllergenStatus(3, true)).toBe("started");
    expect(deriveAllergenStatus(30, true)).toBe("started");
    // A pause is never a downgrade: no count turns into not_started.
    expect(deriveAllergenStatus(0, true)).toBe("not_started");
  });

  it("pauses the climb until three servings carried no reaction note", () => {
    expect(allergenReactionPauses(null, 0)).toBe(false);
    expect(allergenReactionPauses(null, 9)).toBe(false);
    expect(allergenReactionPauses(REACTION, 0)).toBe(true);
    expect(allergenReactionPauses(REACTION, 2)).toBe(true);
    expect(allergenReactionPauses(REACTION, 3)).toBe(false);
  });

  it("holds a reaction during the climb at started (3 servings, one of them reactive)", () => {
    // Three servings logged, the third with a reaction note: two clean.
    expect(ladder(3, 2, REACTION)).toEqual({ status: "started", overridden: false });
  });

  it("leaves a reaction AFTER establishment established, flagged but not downgraded", () => {
    // Three clean servings established it; a fourth reacted. The three that
    // did the establishing already happened, so the status stands and only
    // the badge (`reactionNotedAt` on the wire) is new.
    expect(ladder(4, 3, REACTION)).toEqual({ status: "established", overridden: false });
  });

  it("lets the parent's own mark clear the pause", () => {
    // Same paused row as above plus a mark: established, and flagged
    // `overridden` because the log alone would not have gotten there.
    expect(ladder(3, 2, REACTION, true)).toEqual({ status: "established", overridden: true });
    // The mark also wins from a standing start (a first serving that reacted).
    expect(ladder(1, 0, REACTION, true)).toEqual({ status: "established", overridden: true });
  });

  it("never downgrades a row the log already established, whatever reacted later", () => {
    const rank = { not_started: 0, started: 1, established: 2 } as const;
    for (const clean of [3, 4, 10]) {
      for (const extra of [0, 1, 5]) {
        const { status } = ladder(clean + extra, clean, extra > 0 ? REACTION : null);
        expect(rank[status]).toBe(rank.established);
      }
    }
  });
});

// The maintenance countdown's whole rule (item 363). The server stamps `dueAt`
// with this and the client only renders what it is given, so the date a parent
// is shown is decided here and nowhere else.
describe("allergenDueAt", () => {
  const exposure = "2026-09-01T12:00:00.000Z";

  it("is one maintenance week after the last exposure, for an established row", () => {
    expect(ALLERGEN_MAINTENANCE_DAYS).toBe(7);
    expect(allergenDueAt(exposure, "established")).toBe("2026-09-08T12:00:00.000Z");
  });

  it("is null for a ladder still being climbed", () => {
    // A started row is paced by the intro guidance (days apart, three
    // exposures), not by a maintenance cadence — there is nothing to be late
    // for yet, so there is no date to show.
    expect(allergenDueAt(exposure, "started")).toBeNull();
    expect(allergenDueAt(exposure, "not_started")).toBeNull();
  });

  it("is null when there is no exposure to count from", () => {
    expect(allergenDueAt(null, "established")).toBeNull();
    expect(allergenDueAt(null, "started")).toBeNull();
    // Garbage in is a null, not an Invalid Date rendered at a parent.
    expect(allergenDueAt("not a date", "established")).toBeNull();
  });

  it("carries the exposure's time of day, so the boundary is an instant not a calendar day", () => {
    expect(allergenDueAt("2026-09-01T23:30:00.000Z", "established")).toBe("2026-09-08T23:30:00.000Z");
  });
});

describe("markAllergenEstablishedInputSchema", () => {
  it("accepts an absent body, an absent date, and a past date", () => {
    expect(markAllergenEstablishedInputSchema.parse({})).toEqual({});
    expect(markAllergenEstablishedInputSchema.parse({ establishedAt: undefined })).toEqual({
      establishedAt: undefined,
    });
    const past = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    expect(markAllergenEstablishedInputSchema.parse({ establishedAt: past })).toEqual({ establishedAt: past });
  });

  it("refuses a date beyond the one day of slack, naming its own field", () => {
    const far = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
    const parsed = markAllergenEstablishedInputSchema.safeParse({ establishedAt: far });
    expect(parsed.success).toBe(false);
    // Same slack as `servedAt` — one rule, two fields — but the message says
    // which field a client actually sent wrong.
    expect(parsed.error?.issues[0]?.message).toBe("establishedAt cannot be more than 24h in the future");
  });

  it("keeps the slack, so a parent east of UTC can mark something 'today'", () => {
    const soon = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
    expect(markAllergenEstablishedInputSchema.safeParse({ establishedAt: soon }).success).toBe(true);
  });

  it("refuses a non-datetime string", () => {
    expect(markAllergenEstablishedInputSchema.safeParse({ establishedAt: "2026-09-01" }).success).toBe(false);
    expect(markAllergenEstablishedInputSchema.safeParse({ establishedAt: "" }).success).toBe(false);
  });
});
