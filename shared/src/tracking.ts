import { z } from "zod";
import { foodCategorySchema, foodKindSchema } from "./catalog.js";
import { plateItemSchema, plateItemsInputSchema, plateRatingsSchema, starRatingSchema, timeZoneSchema } from "./plate.js";

/**
 * Per-baby tracking: meals (one sitting, one or more foods — the completion
 * log and the allergen-progress source of truth), derived allergen-ladder
 * progress, and recipe favorites. Shared between
 * server/src/routes/{meals,favorites}.ts and the client's
 * features/tracking/** query layer.
 */

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** One day of slack: a parent east of UTC can log "just now" on a calendar
 * day that has not started in UTC yet. Anything further out is a typo. */
const FUTURE_SLACK_MS = MS_PER_DAY;

/**
 * "A real ISO instant, in the past (give or take the slack)" — the rule
 * behind every parent-entered "when did this happen" field in this file.
 * Written once and named per field so a 400 says which key it is about;
 * `storage.ts`/`symptom.ts` keep their own copies because their fields are
 * their own contracts, but the two fields HERE are the same question asked
 * twice and must never drift apart on the slack.
 */
const pastInstantSchema = (field: string) =>
  z
    .string()
    .datetime({ message: `${field} must be an ISO datetime` })
    .superRefine((value, ctx) => {
      const ms = Date.parse(value);
      if (Number.isNaN(ms)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `${field} is not a real datetime` });
        return;
      }
      if (ms > Date.now() + FUTURE_SLACK_MS) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `${field} cannot be more than 24h in the future` });
      }
    });

export const servedAtSchema = pastInstantSchema("servedAt");

/** Empty string from a form field means "no note", not an empty string.
 * Exported so the storage serve endpoint takes the identical note field. */
export const optionalReactionNote = z
  .string()
  .trim()
  .max(500, "Reaction note must be 500 characters or fewer")
  .nullish()
  .transform((value) => (value ? value : null));

/**
 * A general, non-clinical note on a meal ("ate the whole thing", "second
 * try"). Deliberately a SEPARATE field from `reactionNote`: only
 * `reactionNote` is read as a reaction signal by the AI symptom/snapshot
 * pipeline, so anything written here can never mark a food reactive.
 *
 * Same handling as `optionalReactionNote` — trimmed, `""`/null/undefined all
 * collapse to null, 500 characters max. Exported so the storage create/edit
 * and serve endpoints take the identical field.
 */
export const optionalNotes = z
  .string()
  .trim()
  .max(500, "Notes must be 500 characters or fewer")
  .nullish()
  .transform((value) => (value ? value : null));

/**
 * The PATCH form of `optionalNotes`: an absent key leaves the column alone,
 * where an explicit `null` (or `""`) clears it. `.optional()` short-circuits
 * on `undefined` without running the inner transform, which is exactly the
 * "absent means untouched" semantics a partial update needs.
 */
export const patchNotes = optionalNotes.optional();

// ---------------------------------------------------------------------------
// GET/POST /api/babies/:babyId/meals, PATCH/DELETE /api/meals/:id
// ---------------------------------------------------------------------------

export const babyIdRouteParamSchema = z.object({ babyId: z.string().uuid() });
export const mealIdParamSchema = z.object({ id: z.string().uuid() });

export const mealsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  /** Cursor: only meals served strictly before this timestamp. */
  before: z.string().datetime().optional(),
});
export type MealsQuery = z.infer<typeof mealsQuerySchema>;

/**
 * The final food list for the meal. The client sends what was actually
 * eaten — recipe ingredients are pre-filled and removable client-side, so
 * the server never expands a recipe itself. Duplicates are deduped by the
 * route (and by `meal_foods`' unique index) rather than rejected. Up to 50
 * since ledger 752: two recipes plus extras can pass 25, and PATCH resends
 * every food.
 */
export const MEAL_FOODS_MAX = 50;
export const mealFoodIdsSchema = z.array(z.string().uuid()).min(1).max(MEAL_FOODS_MAX);

/**
 * Ledger 752: the recipes a meal was made from, in the order picked (the
 * first is the meal's title and what older app versions see). Duplicates are
 * deduped by the route. Every id must be a recipe the caller can see.
 */
export const MEAL_RECIPES_MAX = 10;
export const mealRecipeIdsSchema = z.array(z.string().uuid()).max(MEAL_RECIPES_MAX);

// Item 572's star rating lives in plate.ts (a leaf module); re-exported here
// so every older import of it keeps working.
export { STAR_RATING_MAX, starRatingSchema } from "./plate.js";

/**
 * Per-food ratings keyed by food id; `null` clears. Since ledger 752 a food
 * can be rated when it is NOT an ingredient of any of the meal's recipes (an
 * extra beside them, or every food of a loose-food meal), or when it already
 * holds a rating and no recipe this edit adds lists it. A food rated as part
 * of its recipe is refused with a 400 rather than silently dropped.
 */
export const foodRatingsSchema = z.record(z.string().uuid(), starRatingSchema.nullable());

/** Ledger 752: one rating per recipe on the meal, keyed by recipe id; `null`
 * clears. Merged per key on PATCH. */
export const recipeRatingsSchema = z.record(z.string().uuid(), starRatingSchema.nullable());

const MIXED_RECIPE_SHAPES = "Send either recipeIds/recipeRatings or recipeId/recipeRating, not both";

export const createMealInputSchema = z
  .object({
    foodIds: mealFoodIdsSchema,
    /** Ledger 752: the meal's recipes, in order. Attribution only — never
     * expanded into foods server-side. */
    recipeIds: mealRecipeIdsSchema.optional(),
    /** Ledger 752: a rating per recipe on the meal. */
    recipeRatings: recipeRatingsSchema.optional(),
    /** LEGACY single-recipe shape (older app versions and their offline queue):
     * read as `recipeIds: [recipeId]`. Attribution only. */
    recipeId: z
      .string()
      .uuid()
      .nullish()
      .transform((value) => value ?? null),
    /** Defaults to now on the server when omitted. */
    servedAt: servedAtSchema.optional(),
    reactionNote: optionalReactionNote,
    /** General note — never read as a reaction signal. See `optionalNotes`. */
    notes: optionalNotes,
    foodRatings: foodRatingsSchema.optional(),
    /** LEGACY: the single recipe's rating, read as `recipeRatings`. */
    recipeRating: starRatingSchema
      .nullish()
      .transform((value) => value ?? null),
  })
  // The legacy fields are already null when absent (the transforms above), so
  // "legacy sent" is `!== null` here — `!== undefined` would refuse every
  // new-shape create.
  .refine(
    (value) =>
      !(
        (value.recipeId !== null || value.recipeRating !== null) &&
        (value.recipeIds !== undefined || value.recipeRatings !== undefined)
      ),
    { message: MIXED_RECIPE_SHAPES },
  );
export type CreateMealInput = z.input<typeof createMealInputSchema>;

/**
 * PATCH is a true partial update: an absent key leaves that column alone,
 * where an explicit `null` clears it. `reactionNote` therefore cannot reuse
 * `optionalReactionNote`, which collapses undefined into null.
 */
const patchReactionNote = z
  .string()
  .trim()
  .max(500, "Reaction note must be 500 characters or fewer")
  .nullable()
  .optional()
  .transform((value) => (value === undefined ? undefined : value ? value : null));

export const updateMealInputSchema = z
  .object({
    /** Replaces the meal's foods wholesale when present. */
    foodIds: mealFoodIdsSchema.optional(),
    /** Ledger 752: replaces the meal's recipe set when present, in this
     * order. A recipe that stays keeps its rating. */
    recipeIds: mealRecipeIdsSchema.optional(),
    /** Ledger 752: merged per recipe; a recipe absent from the map keeps its
     * rating. Keys must be recipes on the meal after this edit. */
    recipeRatings: recipeRatingsSchema.optional(),
    /** LEGACY (older app versions): the meal's single recipe. On a meal with
     * two or more recipes, anything but the first recipe is a 409. */
    recipeId: z.string().uuid().nullable().optional(),
    servedAt: servedAtSchema.optional(),
    reactionNote: patchReactionNote,
    notes: patchNotes,
    /** Merged per food: a food absent from the map keeps its rating. A food
     * that survives a `foodIds` replacement keeps its rating too. */
    foodRatings: foodRatingsSchema.optional(),
    /** LEGACY: the first recipe's rating. Cleared server-side whenever the
     * recipe changes without a new one. */
    recipeRating: starRatingSchema.nullable().optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "At least one field must be provided",
  })
  .refine(
    (value) =>
      !(
        (value.recipeId !== undefined || value.recipeRating !== undefined) &&
        (value.recipeIds !== undefined || value.recipeRatings !== undefined)
      ),
    { message: MIXED_RECIPE_SHAPES },
  );
export type UpdateMealInput = z.input<typeof updateMealInputSchema>;

/**
 * Ledger 901 (plan SPEC §4.1): the plate shape of POST /api/babies/:babyId/meals.
 * A body with `items` takes this path; one without takes the legacy schema
 * above, unchanged, so older app versions get exactly today's answers.
 * Strict, so `items` beside a legacy key (`foodIds`, `recipeIds`, ...) is a
 * 400 rather than one of the two silently winning.
 */
export const createPlateMealInputSchema = z
  .object({
    items: plateItemsInputSchema,
    servedAt: servedAtSchema.optional(),
    reactionNote: optionalReactionNote,
    notes: optionalNotes,
    /** Ledger 903 (SPEC §3.5): the planned meal this plate serves (a past
     * day's Serve, or today's after a blocked one tap), linked in the same
     * transaction. A planned meal already served is a 409 `already_served`;
     * one dated after today in `tz` is a 400 `future_plan`. */
    plannedMealId: z.string().uuid().optional(),
    /** Required with `plannedMealId`: "today" is the caller's. */
    tz: timeZoneSchema.optional(),
  })
  .strict()
  .refine((value) => value.plannedMealId === undefined || value.tz !== undefined, {
    message: "tz is required with plannedMealId",
    path: ["tz"],
  });
export type CreatePlateMealInput = z.input<typeof createPlateMealInputSchema>;

/**
 * The plate shape of PATCH /api/meals/:id, taken when the body has `items` or
 * `itemRatings`. `items` is the whole plate (kept items by id); a star tap
 * sends `itemRatings` only, merged per item id. An id that is not on the meal
 * any more (another device or a rebuild replaced it) is a 409 `meal_changed`.
 */
export const updatePlateMealInputSchema = z
  .object({
    items: plateItemsInputSchema.optional(),
    itemRatings: plateRatingsSchema.optional(),
    servedAt: servedAtSchema.optional(),
    reactionNote: patchReactionNote,
    notes: patchNotes,
  })
  .strict()
  .refine((value) => (value.items === undefined) !== (value.itemRatings === undefined), {
    message: "Send items or itemRatings, not both",
  });
export type UpdatePlateMealInput = z.input<typeof updatePlateMealInputSchema>;

/** Which PATCH/POST shape a body is: the plate's, or the legacy one. */
export function isPlateMealBody(body: unknown): boolean {
  return typeof body === "object" && body !== null && ("items" in body || "itemRatings" in body);
}

/**
 * A food as it appears inside a meal. `category` is carried so the client
 * can resolve its emoji from the client-side table (keyed by slug with a
 * category fallback); `emoji` overrides that when a parent picked one on a
 * custom food. Optional in the contract because it only exists for custom
 * foods — a catalog food sends `null` and a cached older payload sends
 * nothing at all, and both must keep parsing.
 */
export const mealFoodSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  name: z.string(),
  category: foodCategorySchema,
  emoji: z.string().nullable().optional(),
  /**
   * The storage item this food was served from, or `null` for a meal logged
   * by hand. Only POST /api/storage/:id/serve sets it — logging through
   * /api/babies/:babyId/meals never links to (or decrements) a storage item.
   */
  storageItemId: z.string().uuid().nullable(),
  /** True when the parent has since deleted this custom food; the meal keeps
   * it and says "(deleted)". Optional so an older cached body still parses. */
  deleted: z.boolean().optional(),
  /** This food's allergen slugs, carried on the meal itself (they survive
   * the food's deletion). No screen shows them now: the meal page dropped its
   * allergen chips (ledger 928/933, owner 2026-11-05); kept so the API
   * contract is unchanged. Optional so an older cached body still parses. */
  allergens: z.array(z.string()).optional(),
  /** This food's own rating; null when unrated and for a food rated as part
   * of its recipe. Optional so an older cached body still parses. */
  rating: starRatingSchema.nullable().optional(),
  /** Ledger 752: whether this food is an ingredient of one of the meal's
   * recipes (rated through the recipe, so it shows a star row only when it
   * already holds a rating of its own). Optional so an older cached body
   * still parses. */
  inRecipe: z.boolean().optional(),
  /** See `foodKindSchema`: an `info` food (whole milk) is on the meal but
   * never counted as tried. No screen reads it now (the meal page's "Counted
   * as tried" list is gone, ledger 928/933); kept so the API contract is
   * unchanged. Optional so an older cached body still parses; absent reads
   * as `food`. */
  kind: foodKindSchema.optional(),
});
export type MealFood = z.infer<typeof mealFoodSchema>;

/** Ledger 752: one recipe of a meal, with this meal's rating of it. */
export const mealRecipeSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  rating: starRatingSchema.nullable(),
  /** Ledger 957: the parent has since deleted this custom recipe; the meal
   * keeps it and says "(deleted)". Only ever sent as true. */
  deleted: z.boolean().optional(),
});
export type MealRecipe = z.infer<typeof mealRecipeSchema>;

export const mealItemSchema = z.object({
  id: z.string().uuid(),
  babyId: z.string().uuid(),
  servedAt: z.string(),
  reactionNote: z.string().nullable(),
  /** General note, distinct from `reactionNote` — see `optionalNotes`. */
  notes: z.string().nullable(),
  /** Ledger 752: every recipe of the meal, first-picked first. Optional so
   * an older cached body still parses. */
  recipes: z.array(mealRecipeSchema).optional(),
  /** The FIRST recipe (`recipes[0]`), kept for older app versions. */
  recipeId: z.string().uuid().nullable(),
  recipeTitle: z.string().nullable(),
  /** The first recipe's rating; always null on a loose-food meal. Optional
   * so an older cached body still parses. */
  recipeRating: starRatingSchema.nullable().optional(),
  /** Always at least one food, ordered by name for a stable render. */
  foods: z.array(mealFoodSchema),
  /** Ledger 901: what was on the plate, in plate order. `foods` stays the
   * foods counted as tried. Optional so a cached older body still parses. */
  items: z.array(plateItemSchema).optional(),
  /** Ledger 1160d: the server's write counter for this meal (see
   * `mealIfMatch`). Optional so a cached older body, or an older server's
   * answer during a rollback, still parses. */
  version: z.number().int().positive().optional(),
});
export type MealItem = z.infer<typeof mealItemSchema>;

/**
 * Ledger 1160d: Edit meal's Save names the meal version its copy was made
 * from in an `If-Match` header, as one strong entity tag (`"3"`). The server
 * compares and bumps it in the write's transaction: another version is the
 * 409 `meal_changed`, so a PATCH from an older copy never undoes a newer
 * write. A header, not a body field, so an older server simply ignores it.
 * No header (older apps, star taps) is no check.
 */
export const mealIfMatch = (version: number): string => `"${version}"`;

/** Ledger 1160d: a PATCH's 409 `meal_changed` carries the meal as it is now,
 * so Edit reloads from that answer instead of a GET (on a stalled connection
 * the GET may be the very request that is not answering). An older server's
 * refusal has none: `undefined`, and the page fetches the meal. */
export const mealChangedBodySchema = z.object({ error: z.literal("meal_changed"), meal: mealItemSchema.optional() });
export function mealChangedCopy(body: unknown): MealItem | undefined {
  // Validated, but handed on as the server sent it (key order included), so
  // it compares as JSON exactly like the same meal from a GET.
  return mealChangedBodySchema.safeParse(body).success ? (body as { meal?: MealItem }).meal : undefined;
}

/** The version an `If-Match` header names: `undefined` for no header (or
 * `*`, any version), `null` for one that is not a single strong `"<n>"`. */
export function parseMealIfMatch(header: string | string[] | undefined): number | undefined | null {
  if (header === undefined) return undefined;
  if (Array.isArray(header)) return null;
  const value = header.trim();
  if (value === "*") return undefined;
  const match = /^"([1-9][0-9]{0,9})"$/.exec(value);
  const version = match ? Number(match[1]) : NaN;
  return Number.isSafeInteger(version) && version <= 2147483647 ? version : null;
}

export const mealsResponseSchema = z.object({ items: z.array(mealItemSchema) });
export type MealsResponse = z.infer<typeof mealsResponseSchema>;

// ---------------------------------------------------------------------------
// GET /api/babies/:babyId/ratings (+ /history)
// ---------------------------------------------------------------------------

/**
 * Item 573: one baby's ratings of one food or recipe. A food's summary counts
 * the food's own stars (a loose food, or an extra beside a meal's recipes) —
 * a recipe's rating never counts toward its ingredient foods. A recipe's
 * summary counts its stars on every meal it was part of (ledger 754). `latest` is the
 * rating on the most recently served rated meal, and `lastRatedAt` is when
 * that meal was served.
 */
export const ratingSummarySchema = z.object({
  average: z.number(),
  count: z.number().int().min(1),
  latest: starRatingSchema,
  lastRatedAt: z.string(),
});
export type RatingSummary = z.infer<typeof ratingSummarySchema>;

/** Summaries keyed by food id and by recipe id; an unrated item is absent. */
export const ratingsResponseSchema = z.object({
  foods: z.record(z.string().uuid(), ratingSummarySchema),
  recipes: z.record(z.string().uuid(), ratingSummarySchema),
});
export type RatingsResponse = z.infer<typeof ratingsResponseSchema>;

/** Exactly one of the two: the history of one food or of one recipe. */
export const ratingHistoryQuerySchema = z
  .object({ foodId: z.string().uuid().optional(), recipeId: z.string().uuid().optional() })
  .refine((value) => (value.foodId === undefined) !== (value.recipeId === undefined), {
    message: "Exactly one of foodId or recipeId",
  });
export type RatingHistoryQuery = z.infer<typeof ratingHistoryQuerySchema>;

/** Every rating, oldest meal first — the points of the detail-page graph. */
export const ratingHistoryResponseSchema = z.object({
  points: z.array(z.object({ servedAt: z.string(), rating: starRatingSchema })),
  /**
   * Item 715: how many of this baby's meals have this food on them (or, for
   * a recipe, have that recipe among their recipes), counted server-side over every meal — the
   * food page's exact "served N times". Rides on this response because every
   * meal write already refreshes it. Optional so an older cached body still
   * parses.
   */
  servedCount: z.number().int().min(0).optional(),
});
export type RatingHistoryResponse = z.infer<typeof ratingHistoryResponseSchema>;

// ---------------------------------------------------------------------------
// GET /api/babies/:babyId/allergen-progress
// ---------------------------------------------------------------------------

export const allergenStatusSchema = z.enum(["not_started", "started", "established"]);
export type AllergenStatus = z.infer<typeof allergenStatusSchema>;

/**
 * Servings it takes to call an allergen established — the "3" in the rule
 * the ladder header states in words ("Established after 3 servings without a
 * reaction."). Exported so the copy, the derivation and the "2 of 3
 * servings" progress fact all count to the same number.
 */
export const ALLERGEN_ESTABLISHED_SERVINGS = 3;

/**
 * 0 exposures = not started, 1-2 = started, 3+ = established — unless a
 * noted reaction is still pausing the climb (`reactionNoted`), which keeps
 * the row at `started` however many servings are behind it. The single place
 * this rule is spelled out — the server route and its tests both call this
 * instead of re-deriving the thresholds.
 *
 * `exposures` stays the row's whole count (one per meal that carried a
 * counting food for this allergen, any timing — ledger 836); the pause is a separate question, asked by
 * `allergenReactionPauses`, so that this function keeps taking the same
 * number the API reports. A pause is never a downgrade: it only withholds
 * the promotion, and `unionAllergenStatus` still lets a parent's mark
 * establish the allergen over it.
 */
export function deriveAllergenStatus(exposures: number, reactionNoted = false): AllergenStatus {
  if (exposures <= 0) return "not_started";
  if (reactionNoted || exposures < ALLERGEN_ESTABLISHED_SERVINGS) return "started";
  return "established";
}

/**
 * Whether a noted reaction still pauses this allergen's climb, which is the
 * rule "established after 3 servings WITHOUT a reaction" read as a predicate:
 * a reaction pauses the ladder until the log holds
 * `ALLERGEN_ESTABLISHED_SERVINGS` servings that carried no reaction note.
 *
 * Two consequences worth stating, because they are the whole point:
 *  - A reaction DURING the climb (say the third serving) leaves the row
 *    started — there are only two clean servings behind it — so the app
 *    never calls something settled while the parent is still worried.
 *  - A reaction AFTER establishment changes no status: the three clean
 *    servings that established it already happened, so the row keeps its
 *    `established` standing and only gains the caution badge.
 *
 * `cleanExposures` counts exposures whose meal carries no reaction note; it
 * is a fact off the meal log, where the threshold it is compared against is
 * the rule, which is why the comparison lives here and not in the server.
 */
export function allergenReactionPauses(reactionNotedAt: string | null, cleanExposures: number): boolean {
  if (!reactionNotedAt) return false;
  return cleanExposures < ALLERGEN_ESTABLISHED_SERVINGS;
}

/**
 * The union of the derived ladder and the parent's manual overrides
 * (PUT /api/babies/:babyId/allergens/:key/established), and the single place
 * that precedence is spelled out — the progress route and the AI baby-profile
 * summary both call this instead of re-implementing the rule.
 *
 * Rules, in order:
 *  - Derived-established wins outright. An allergen the meal log already
 *    proves established reads `established` with `overridden: false`, even
 *    when a stray override row also exists — the flag answers "is this
 *    status only true because a parent said so?", so real data always
 *    un-flags it. (A client labelling "marked by you" therefore never
 *    labels a row the log itself supports.)
 *  - Otherwise an override promotes to `established` with `overridden: true`.
 *  - Otherwise the derived status stands as-is.
 *
 * An override can only ever promote: `started` never falls back to
 * `not_started`, and `established` is never downgraded, whatever the
 * overrides table says. `exposures`/`firstAt`/`lastServedAt` stay purely
 * derived — an override contributes a status, and the only date it carries
 * is its own `establishedAt`, which feeds `lastExposureAt`/`dueAt` and never
 * the meal-log facts.
 *
 * The precedence is unchanged by the reaction pause: `reactionNoted` only
 * feeds the DERIVED half, so a paused row reads `started` on its own and a
 * parent's mark still wins over it — marking is exactly how a parent says
 * "we talked to the doctor, this one is fine", and it reports
 * `overridden: true` because the log alone would not have gotten there.
 */
export function unionAllergenStatus(
  exposures: number,
  hasOverride: boolean,
  reactionNoted = false,
): { status: AllergenStatus; overridden: boolean } {
  const derived = deriveAllergenStatus(exposures, reactionNoted);
  if (derived === "established") return { status: "established", overridden: false };
  if (hasOverride) return { status: "established", overridden: true };
  return { status: derived, overridden: false };
}

/**
 * How long an established allergen may go unserved before the app asks for
 * another one. The Learn article ("Introducing allergens") advises serving an
 * established allergen two to three times a week, so a week is the outer edge
 * of that cadence rather than a nag on top of it.
 *
 * Exported so the server's `dueAt` and the client's countdown copy cannot
 * disagree about the same date.
 */
export const ALLERGEN_MAINTENANCE_DAYS = 7;

/**
 * The single place the maintenance countdown is derived. `null` whenever
 * there is nothing to count down from — a row that is not established yet, or
 * an established one with no exposure behind it at all (which cannot happen
 * today: every established row has either a serve or a mark, and both set
 * `lastExposureAt`).
 */
export function allergenDueAt(lastExposureAt: string | null, status: AllergenStatus): string | null {
  if (status !== "established" || !lastExposureAt) return null;
  const ms = Date.parse(lastExposureAt);
  if (Number.isNaN(ms)) return null;
  return new Date(ms + ALLERGEN_MAINTENANCE_DAYS * MS_PER_DAY).toISOString();
}

export const allergenProgressItemSchema = z.object({
  allergenSlug: z.string(),
  allergenName: z.string(),
  /** allergens.intro_guidance — included so the ladder tracker needs only
   * this one request, not a second round trip for guidance copy. */
  introGuidance: z.string(),
  /** Always the DERIVED exposure count — an override never inflates it. */
  exposures: z.number().int().nonnegative(),
  firstAt: z.string().nullable(),
  /**
   * The most recent `meals.servedAt` across every food carrying this allergen
   * for this baby, ISO-8601, or null when the log holds no exposure at all.
   * Purely derived, exactly like `exposures`/`firstAt`: a parent override
   * establishes the allergen but carries no date, so an override-only row
   * reads `lastServedAt: null` — which is what lets the client say "no serves
   * logged yet" instead of inventing a recency it does not have.
   */
  lastServedAt: z.string().nullable(),
  /**
   * The date the parent's "we established this" mark claims
   * (`allergen_overrides.established_at`), ISO, or null when this baby has no
   * mark for this allergen at all.
   *
   * On the wire in its own right rather than inferred from `lastExposureAt`:
   * the max hides the mark the moment a newer meal overtakes it, which is
   * exactly when the detail page still owes the parent the "Marked
   * established <date>" line it has always promised. Independent of
   * `overridden` — a mark exists or it does not, where `overridden` answers
   * the separate question of whether the STATUS needed it.
   */
  establishedAt: z.string().nullable(),
  /**
   * The most recent moment this baby is KNOWN to have met the allergen: the
   * later of `lastServedAt` and the parent's "we established this" mark, ISO
   * or null when neither exists.
   *
   * Deliberately a different fact from `lastServedAt`, which stays the
   * meal-log-only answer the detail page prints under "Last served". A mark
   * is not a serve — it is a parent saying the serves happened before the
   * app existed — so folding the two into one field would make the detail
   * page claim a meal that was never logged. The maintenance countdown reads
   * THIS one, because "when did we last meet this allergen" is the question
   * it is actually asking.
   */
  lastExposureAt: z.string().nullable(),
  /**
   * When this allergen is due for another serve: `lastExposureAt` plus
   * `ALLERGEN_MAINTENANCE_DAYS`, and null for anything not yet established
   * (a ladder still being climbed is paced by the intro guidance, not by a
   * maintenance cadence). Server-computed so every surface counts down from
   * the same instant — see `allergenDueAt`.
   */
  dueAt: z.string().nullable(),
  /**
   * The `servedAt` of the most recent meal that both carried this allergen
   * and was logged with a (non-empty) reaction note, ISO, or null when the
   * log holds none. The meal's date, not the moment the note was typed —
   * there is no timestamp on the note itself, and the serving is the event
   * the parent is being reminded of.
   *
   * On the wire in its own right rather than folded into `status`, because
   * the two answer different questions: the badge ("Reaction noted", with
   * "Consider talking to your doctor.") is owed to a row whose
   * three clean servings already established it just as much as to one still
   * climbing — see `allergenReactionPauses`, which is the only place the
   * reaction touches the status.
   */
  reactionNotedAt: z.string().nullable(),
  /** Derived status unioned with the parent's override — see `unionAllergenStatus`. */
  status: allergenStatusSchema,
  /**
   * True only when `status` is `established` BECAUSE of a parent override and
   * the derived exposures alone would not have gotten there. Never true for a
   * `started`/`not_started` row, and never true when the meal log already
   * establishes the allergen. See `unionAllergenStatus`.
   */
  overridden: z.boolean(),
});
export type AllergenProgressItem = z.infer<typeof allergenProgressItemSchema>;

export const allergenProgressResponseSchema = z.object({
  items: z.array(allergenProgressItemSchema),
  /** Distinct foods this baby has eaten in any logged meal (recipe meals
   * count their ingredient foods; a since-deleted custom food still counts).
   * Home's header reads "8 months · 23 foods tried" from it (item 680). */
  foodsTried: z.number().int().min(0),
});
export type AllergenProgressResponse = z.infer<typeof allergenProgressResponseSchema>;

// ---------------------------------------------------------------------------
// PUT/DELETE /api/babies/:babyId/allergens/:key/established
// ---------------------------------------------------------------------------

/**
 * `:key` is an `allergens.slug`. The shape check here is cheap and only
 * screens out things a slug can never be — the CANONICAL list is the seeded
 * `allergens` table, and the route still looks the key up there before
 * writing, so an unknown-but-well-formed key is a 400 too.
 */
export const allergenKeySchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9]+(?:_[a-z0-9]+)*$/, "allergen key must be a lowercase slug");

/**
 * Only the `:key` half. `:babyId` is parsed separately with
 * `babyIdRouteParamSchema` because the two halves fail differently: a
 * malformed/foreign baby id is a 404 (it cannot name a row this caller owns),
 * where a malformed or unknown allergen key is a 400.
 */
export const allergenKeyParamSchema = z.object({ key: allergenKeySchema });
export type AllergenKeyParams = z.infer<typeof allergenKeyParamSchema>;

/**
 * The PUT's optional body. "We established this one months ago" is a claim
 * about the past, so the parent may say WHEN — and the maintenance countdown
 * starts from that instant rather than from the moment they tapped the
 * button. Omitted (and an empty body, which is what the pre-item-364 client
 * still sends) means now.
 *
 * Same past-only rule as `servedAt`, for the same reason: a date in the
 * future is a typo, not an assertion, and the one day of slack keeps a parent
 * east of UTC from being told "today" is the future.
 */
export const markAllergenEstablishedInputSchema = z.object({
  /** When the parent says it was established; absent means now. Past only, with the same day of slack as servedAt. */
  establishedAt: pastInstantSchema("establishedAt").optional(),
});
export type MarkAllergenEstablishedInput = z.input<typeof markAllergenEstablishedInputSchema>;

// ---------------------------------------------------------------------------
// GET /api/babies/:babyId/allergen-progress/:slug
// ---------------------------------------------------------------------------

/**
 * Both halves of the detail route's path. `:babyId` still fails as a 404
 * (a malformed id cannot name a row this caller owns) and so does an
 * unknown `:slug` — unlike the override routes, where a bad key is a 400,
 * this one is a page address: "no such allergen" and "not your baby" are the
 * same dead end and answer the same way.
 */
export const allergenDetailParamsSchema = z.object({
  babyId: z.string().uuid(),
  slug: allergenKeySchema,
});
export type AllergenDetailParams = z.infer<typeof allergenDetailParamsSchema>;

/**
 * A food carrying this allergen: the seeded catalog plus the CALLER's own
 * custom foods (another parent's custom foods are invisible here, exactly as
 * they are everywhere else — see the catalog's visibility rule). `emoji` is
 * the parent's pick on a custom food and null for catalog rows, which resolve
 * theirs from the client's slug/category table.
 */
export const allergenDetailFoodSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  name: z.string(),
  category: foodCategorySchema,
  emoji: z.string().nullable(),
  isCustom: z.boolean(),
  /** A custom food the parent deleted. Still listed, because meals that
   * served it still count toward this allergen; the page marks it and offers
   * no "Log meal". Optional so an older cached body still parses. */
  deleted: z.boolean().optional(),
  /** False when this food's tag for THIS allergen does not always move the
   * ladder (ledger 836: butter and whole milk for Milk, sesame oil for
   * Sesame; whole milk on its own does, see `countsWhenAlone`). The page
   * says why under the food. Optional for older cached bodies; absent
   * reads as counting. */
  countsTowardProgress: z.boolean().optional(),
  /** True when a non-counting tag still counts for a meal in which this
   * food is not an ingredient of any of the meal's recipes (ledger 864:
   * whole milk served on its own counts, milk cooked into a recipe doesn't).
   * Optional for older cached bodies; absent reads as false. */
  countsWhenAlone: z.boolean().optional(),
});
export type AllergenDetailFood = z.infer<typeof allergenDetailFoodSchema>;

/**
 * One meal that exposed this baby to the allergen. `foods` lists ONLY the
 * allergen-carrying foods of that meal — the rest of the plate is not what
 * this page is about — so it is a subset of the meal's real foods and always
 * has at least one entry.
 */
export const allergenDetailExposureSchema = z.object({
  mealId: z.string().uuid(),
  servedAt: z.string(),
  foods: z.array(
    z.object({
      id: z.string().uuid(),
      name: z.string(),
      emoji: z.string().nullable(),
      deleted: z.boolean().optional(),
    }),
  ),
  /** False when no allergen food of this meal was a serving there (ledger
   * 836, 864: butter, sesame oil, milk cooked into one of the meal's
   * recipes): the meal is real history and stays listed (its reaction
   * matters), but it was not one of the 3 servings. Optional for
   * older cached bodies; absent reads as counted. */
  counted: z.boolean().optional(),
  /** `meals.reactionNote` under the name this page reads it by. */
  reaction: z.string().nullable(),
  notes: z.string().nullable(),
  /** Ledger 1146: the ids of the meal's plate items (`MealItem.items[].id`,
   * a container's `parts[].id`) that carried this allergen, in plate order,
   * read from what the meal recorded (a recipe edited or deleted since still
   * counts). Empty when none of them is known (a meal without plate items).
   * Optional: an older server or cached body leaves it out (plate order). */
  itemIds: z.array(z.string().uuid()).optional(),
});
export type AllergenDetailExposure = z.infer<typeof allergenDetailExposureSchema>;

/**
 * `progress` is byte-for-byte the item the ladder route returns for this
 * allergen — both come out of the same derivation helper, so the detail page
 * can never disagree with the row that opened it. `exposures` is newest
 * first and capped; an allergen established by a parent override alone has
 * an empty list and a null `lastServedAt`, because an override carries a
 * status and never a date.
 */
export const allergenDetailSchema = z.object({
  progress: allergenProgressItemSchema,
  foods: z.array(allergenDetailFoodSchema),
  exposures: z.array(allergenDetailExposureSchema),
});
export type AllergenDetail = z.infer<typeof allergenDetailSchema>;

// ---------------------------------------------------------------------------
// PUT/DELETE /api/recipes/:id/favorite, GET /api/favorites
// ---------------------------------------------------------------------------

export const favoriteRecipeIdParamSchema = z.object({ id: z.string().uuid() });

export const favoriteItemSchema = z.object({
  recipeId: z.string().uuid(),
  title: z.string(),
  minAgeMonths: z.number().int(),
  /** Curated claim OR a high-iron ingredient, exactly as the recipes list
   * and the recipe detail derive it. */
  ironFocus: z.boolean(),
  /** Derived the same way the recipes list derives it — see
   * `GET /api/favorites`. */
  vitaminCHigh: z.boolean(),
  /** Derived the same way the recipes list derives it. */
  fiberHigh: z.boolean(),
  allergens: z.array(z.string()),
});
export type FavoriteItem = z.infer<typeof favoriteItemSchema>;

export const favoritesResponseSchema = z.object({ items: z.array(favoriteItemSchema) });
export type FavoritesResponse = z.infer<typeof favoritesResponseSchema>;
