import { useEffect, useState } from "react";
import { QueryObserver, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import type {
  AllergenProgressResponse,
  CreatePlateMealInput,
  FavoriteItem,
  FavoritesResponse,
  MealItem,
  MealsResponse,
  RatingHistoryQuery,
  StorageItem,
  UpdatePlateMealInput,
} from "@blw/shared";
import {
  createMeal,
  deleteAllergenOverride,
  deleteFavorite,
  deleteMeal,
  fetchAllergenDetail,
  fetchAllergenProgress,
  fetchFavorites,
  fetchMeal,
  fetchMeals,
  fetchRatingHistory,
  fetchRatings,
  putAllergenOverride,
  putFavorite,
  updateMeal,
  type MealsQuery,
} from "./api.js";
import { useCelebration, type CelebrationOptions } from "../../components/ui/Celebration.js";
import { ApiError } from "../../lib/api.js";
import { track } from "../../lib/usage/track.js";
import {
  ageDaysBucket,
  backdatedBucket,
  daysBetween,
  failureKind,
  foodCountBucket,
  freshnessAtChange,
  isBackdatedMark,
  isOffline,
  mealRecipeKindProps,
  mealViaFromLocation,
} from "../../lib/usage/properties.js";
import { catalogKeys } from "../catalog/hooks.js";
import { EDIT_FRESH_WAIT_MS, containersEmptiedBy, staleLeaveOut } from "../plate/plate.js";

export const trackingKeys = {
  meals: (babyId: string) => ["meals", babyId] as const,
  /** One meal (GET /api/meals/:id). Not under "meals": those caches hold
   * lists, and every meal mutation rewrites them as lists. */
  meal: (id: string) => ["meal", id] as const,
  allergenProgress: (babyId: string) => ["allergen-progress", babyId] as const,
  /** Prefix covering every allergen's detail for one baby — invalidating it
   * refreshes whichever detail page happens to be cached, without the caller
   * knowing which slug that is. */
  allergenDetails: (babyId: string) => ["allergen-detail", babyId] as const,
  allergenDetail: (babyId: string, allergenSlug: string) => ["allergen-detail", babyId, allergenSlug] as const,
  favorites: ["favorites"] as const,
  /** Prefix: the summaries AND every cached history for one baby, so a meal
   * mutation refreshes both with one invalidation. */
  ratings: (babyId: string) => ["ratings", babyId] as const,
  ratingHistory: (babyId: string, target: RatingHistoryQuery) => ["ratings", babyId, "history", target] as const,
};

/** Every query that has to change when this baby's allergen picture does:
 * the ladder AND any cached detail page for it. Used by the override
 * mutations and by every meal mutation (a meal edit can move exposures). */
/** Exported only so a test can pin that BOTH allergen surfaces are invalidated. */
export function invalidateAllergenQueries(queryClient: QueryClient, babyId: string): void {
  void queryClient.invalidateQueries({ queryKey: trackingKeys.allergenProgress(babyId) });
  void queryClient.invalidateQueries({ queryKey: trackingKeys.allergenDetails(babyId) });
}

export function useMeals(babyId: string | undefined, query: MealsQuery = {}) {
  return useQuery({
    queryKey: [...trackingKeys.meals(babyId ?? ""), query],
    queryFn: () => fetchMeals(babyId as string, query),
    enabled: Boolean(babyId),
    staleTime: 15_000,
  });
}

/**
 * One meal with its plate, for Edit meal (ledger 902). Fetched fresh on
 * every visit (`refetchOnMount: "always"`, even when another page holds a
 * copy, e.g. an allergen's out-of-window row, ledger 1152a) and dropped when
 * the page closes (`gcTime: 0`), and never on its own afterwards: the plate
 * is built once from it (`resolvePlateStart` waits for this visit's answer),
 * and a save names its item ids, so it must never be a cached copy another
 * save has replaced (the server's 409 `meal_changed`). The page refetches it
 * on that 409. While it stalls, the page may show the copy the device holds
 * (`useCachedMeal`, ledger 1159b) until this answer replaces it.
 */
export function useMeal(id: string | undefined) {
  return useQuery({
    queryKey: trackingKeys.meal(id ?? ""),
    queryFn: () => fetchMeal(id as string),
    enabled: Boolean(id),
    gcTime: 0,
    staleTime: Infinity,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/**
 * Ledger 1159b: the copy of one meal this device already holds, for Edit
 * meal to show while its own GET stalls: the meal's own entry (an allergen
 * page's out-of-window row) or its row in any cached meals list (Home's Food
 * log, See all). Lists hold the same `MealItem`, plate items included.
 */
export function cachedMeal(queryClient: QueryClient, id: string): MealItem | undefined {
  const own = queryClient.getQueryData<MealItem>(trackingKeys.meal(id));
  if (own) return own;
  for (const [, data] of queryClient.getQueriesData<MealsResponse>({ queryKey: ["meals"] })) {
    const row = data?.items.find((meal) => meal.id === id);
    if (row) return row;
  }
  return undefined;
}

/** Edit meal's held copy (`cachedMeal`) and whether its GET has had
 * `EDIT_FRESH_WAIT_MS` online since the page opened this meal (ledger 1159b):
 * time offline is no wait, so the wait starts over on reconnect. */
export function useCachedMeal(id: string | undefined, offline = false): { cached: MealItem | undefined; waited: boolean } {
  const queryClient = useQueryClient();
  const [waitedFor, setWaitedFor] = useState<string | null>(null);
  useEffect(() => {
    if (!id || offline) return;
    const timer = setTimeout(() => setWaitedFor(id), EDIT_FRESH_WAIT_MS);
    return () => {
      clearTimeout(timer);
      setWaitedFor(null);
    };
  }, [id, offline]);
  return { cached: id ? cachedMeal(queryClient, id) : undefined, waited: !offline && id !== undefined && waitedFor === id };
}

/** One allergen's full story — progress row, the foods carrying it, and this
 * baby's exposure history. Sits alongside `useAllergenProgress`; both are
 * invalidated together by every mutation that can move either. */
export function useAllergenDetail(babyId: string | undefined, allergenSlug: string | undefined) {
  return useQuery({
    queryKey: trackingKeys.allergenDetail(babyId ?? "", allergenSlug ?? ""),
    queryFn: () => fetchAllergenDetail(babyId as string, allergenSlug as string),
    enabled: Boolean(babyId && allergenSlug),
    staleTime: 15_000,
  });
}

/** Item 573: this baby's rating summaries for the Foods / Recipes cards. */
export function useRatings(babyId: string | undefined) {
  return useQuery({
    queryKey: trackingKeys.ratings(babyId ?? ""),
    queryFn: () => fetchRatings(babyId as string),
    enabled: Boolean(babyId),
    staleTime: 15_000,
  });
}

/** Item 575: the points of one food's or recipe's rating graph. */
export function useRatingHistory(babyId: string | undefined, target: RatingHistoryQuery) {
  return useQuery({
    queryKey: trackingKeys.ratingHistory(babyId ?? "", target),
    queryFn: () => fetchRatingHistory(babyId as string, target),
    enabled: Boolean(babyId && (target.foodId || target.recipeId)),
    staleTime: 15_000,
  });
}

export function useAllergenProgress(babyId: string | undefined) {
  return useQuery({
    queryKey: trackingKeys.allergenProgress(babyId ?? ""),
    queryFn: () => fetchAllergenProgress(babyId as string),
    enabled: Boolean(babyId),
    staleTime: 15_000,
  });
}

export interface MarkAllergenEstablishedVariables {
  allergenSlug: string;
  /** ISO instant the parent says this allergen was established — the
   * maintenance countdown runs from here, so it is required rather than
   * optional: an omitted one would silently restart the clock at "now". */
  establishedAt: string;
}

/**
 * PUT /api/babies/:babyId/allergens/:key/established — "we already
 * established this before the app" override; see `unionAllergenStatus` in
 * shared/src/tracking.ts for how it's unioned with the derived ladder.
 */
export function useMarkAllergenEstablished(babyId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ allergenSlug, establishedAt }: MarkAllergenEstablishedVariables) => {
      if (!babyId) throw new Error("useMarkAllergenEstablished called with no active baby");
      return putAllergenOverride(babyId, allergenSlug, { establishedAt });
    },
    onSuccess: (_result, variables) => {
      // Never the date and never the allergen: how far back a parent had to
      // reach is a product question ("is the When field earning its keep?"),
      // and `backdated` is the whole answer.
      track("allergen_marked", { action: "mark", backdated: isBackdatedMark(variables.establishedAt) });
    },
    onSettled: () => {
      if (!babyId) return;
      invalidateAllergenQueries(queryClient, babyId);
    },
  });
}

/** Undo for `useMarkAllergenEstablished` — DELETE is idempotent too. */
export function useUndoAllergenEstablished(babyId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (allergenSlug: string) => {
      if (!babyId) throw new Error("useUndoAllergenEstablished called with no active baby");
      return deleteAllergenOverride(babyId, allergenSlug);
    },
    onSuccess: () => {
      // Undo carries no date at all — there is nothing to backdate, so the
      // flag is false rather than "unknown".
      track("allergen_marked", { action: "undo", backdated: false });
    },
    onSettled: () => {
      if (!babyId) return;
      invalidateAllergenQueries(queryClient, babyId);
    },
  });
}

export function useFavorites() {
  return useQuery({
    queryKey: trackingKeys.favorites,
    queryFn: fetchFavorites,
    staleTime: 30_000,
  });
}

/** Whether a recipe is currently favorited, derived from the favorites list
 * already cached for the page (no extra request per recipe). */
export function useIsFavorited(recipeId: string | undefined): boolean {
  const { data } = useFavorites();
  return Boolean(recipeId && data?.items.some((item) => item.recipeId === recipeId));
}

export interface MealCelebrationContext {
  previousProgress: AllergenProgressResponse | undefined;
  hadAnyMeals: boolean;
}

/**
 * Snapshot taken just before a new meal is created — whether any meals
 * already existed, and each allergen's status — so `celebrateForNewMeal` can
 * later diff a fresh fetch against it and fire at most one celebration.
 * Taken by both mutations that produce a brand-new meal (`useCreateMeal` and
 * the plan's one-tap Serve).
 *
 * "Any meals" is never read off a list the cache doesn't hold (a cold /plan
 * has none, VERIFY-p4-c1 #1): a loaded first page (no `before` cursor) with
 * meals says "yes"; otherwise one meal is asked for, since an empty cached
 * page may be stale (VERIFY-p44-c1). When that ask
 * fails the answer is "had meals": a missed "First food logged!" beats a
 * wrong one.
 */
export async function snapshotMealCelebrationContext(
  queryClient: QueryClient,
  babyId: string | undefined,
): Promise<MealCelebrationContext | undefined> {
  if (!babyId) return undefined;
  const previousProgress = queryClient.getQueryData<AllergenProgressResponse>(trackingKeys.allergenProgress(babyId));
  const firstPages = queryClient
    .getQueriesData<MealsResponse>({ queryKey: trackingKeys.meals(babyId) })
    .filter(([key, data]) => data !== undefined && !(key[2] as MealsQuery | undefined)?.before);
  // A cached first page WITH meals settles it. An empty one may be stale (a
  // meal logged on another device while it sat on disk), so it is re-asked.
  if (firstPages.some(([, data]) => data!.items.length > 0)) return { previousProgress, hadAnyMeals: true };
  const hadAnyMeals = await fetchMeals(babyId, { limit: 1 }).then(
    ({ items }) => items.length > 0,
    () => true,
  );
  return { previousProgress, hadAnyMeals };
}

/**
 * The app's two celebration moments for a freshly-created meal: the very
 * first meal ever logged ("First food logged!"), or — otherwise — an
 * allergen that crossed into "established" as a result of this meal. Fires
 * at most one, diffing a fresh allergen-progress fetch against the snapshot
 * `snapshotMealCelebrationContext` took just before the mutation.
 */
export function celebrateForNewMeal(
  babyId: string,
  context: MealCelebrationContext | undefined,
  celebrate: (options: CelebrationOptions) => void,
): void {
  if (!context?.hadAnyMeals) {
    celebrate({ title: "First food logged!", emoji: "🎉" });
    return;
  }

  void fetchAllergenProgress(babyId).then((fresh) => {
    const previousStatus = new Map((context.previousProgress?.items ?? []).map((item) => [item.allergenSlug, item.status]));
    const newlyEstablished = fresh.items.find(
      (item) => item.status === "established" && previousStatus.get(item.allergenSlug) !== "established",
    );
    if (newlyEstablished) {
      celebrate({ title: `${newlyEstablished.allergenName} is established!`, emoji: "🌟" });
    }
  });
}

/**
 * The one fact about a save that the ROUTE cannot tell us, and that the
 * payload does not carry either: whether the parent had the "+ Save
 * leftovers to storage" switch on. Everything else in `meal_logged` is
 * derived from the input, the celebration snapshot or the URL.
 */
export interface CreateMealUsage {
  /**
   * Whether the leftovers switch was on when Save was pressed — i.e. whether
   * the parent ASKED for leftovers. Whether the storage write then succeeded
   * is `storage_item_added`'s business, not this event's.
   */
  leftoversSaved: boolean;
  /** The plate's containers as Storage had them when Save was pressed, so a
   * serve that empties one sends its `storage_item_closed` (the save's answer
   * is the meal alone). */
  containers?: readonly StorageItem[];
}

/**
 * Creating a meal (Log meal and Serve, both the plate page since ledger 902)
 * also drives the app's celebration moments — see `celebrateForNewMeal` —
 * and never fires on edit/delete.
 *
 * It is also where `meal_logged` is measured: once, on success, never per
 * network attempt, so a retried save cannot be counted twice. The props are
 * buckets and booleans read off the input and the saved meal — `has_notes`
 * is whether a note exists, never the note; `food_count` is what the meal
 * counts as tried, and `recipe_kind` reads its distinct recipes (SPEC §6).
 */
export function useCreateMeal(babyId: string | undefined, usage: CreateMealUsage = { leftoversSaved: false }) {
  const queryClient = useQueryClient();
  const { celebrate } = useCelebration();
  return useMutation({
    mutationFn: (input: CreatePlateMealInput) => {
      if (!babyId) throw new Error("useCreateMeal called with no active baby");
      return createMeal(babyId, input);
    },
    onMutate: () => snapshotMealCelebrationContext(queryClient, babyId),
    onSuccess: (created, input, context) => {
      const via = mealViaFromLocation();
      track("meal_logged", {
        food_count: foodCountBucket(created.foods.length),
        // Ledger 759: two or more recipes are `several` (+ `includes_basic`).
        ...mealRecipeKindProps(
          queryClient,
          created.recipes?.map((recipe) => recipe.id) ?? (created.recipeId ? [created.recipeId] : []),
        ),
        from_storage: input.items.some((item) => item.kind === "storage"),
        via,
        // A planned meal served through the plate (SPEC §6).
        ...(via === "plan" && { one_tap: false }),
        leftovers_saved: usage.leftoversSaved,
        has_notes: Boolean(input.notes || input.reactionNote),
        // The celebration snapshot already answers "had this baby eaten
        // anything before?", so the funnel's most important step costs no
        // extra query.
        is_first_meal: context?.hadAnyMeals !== true,
        backdated: backdatedBucket(input.servedAt ?? new Date()),
        offline: isOffline(),
        has_left_out: input.items.some((item) => item.kind === "recipe" && (item.leftOutFoodIds?.length ?? 0) > 0),
      });
      afterNewMeal(queryClient, babyId, created, containersEmptiedBy(input.items, usage.containers ?? []), context, celebrate);
    },
    onError: (error) => {
      track("meal_save_failed", { via: mealViaFromLocation(), kind: failureKind(error), offline: isOffline() });
      refetchChangedRecipe(queryClient, error);
    },
    onSettled: () => invalidateAfterNewMeal(queryClient, babyId),
  });
}

/**
 * What every brand-new meal does once saved, whichever route logged it (the
 * plate, or a planned meal's one-tap Serve): each tracked container it
 * emptied is a close the server made in the same write, the only one nobody
 * presses Remove for (never the container itself, only buckets); the meal
 * joins the cached lists; and the celebrations fire.
 */
export function afterNewMeal(
  queryClient: QueryClient,
  babyId: string | undefined,
  created: MealItem,
  emptied: readonly StorageItem[],
  context: MealCelebrationContext | undefined,
  celebrate: (options: CelebrationOptions) => void,
): void {
  for (const item of emptied) {
    track("storage_item_closed", {
      to: "finished",
      via: "serve_depleted",
      freshness_at_change: freshnessAtChange(item),
      age_days_bucket: ageDaysBucket(daysBetween(item.preparedAt)),
    });
  }
  if (!babyId) return;
  const snapshots = queryClient.getQueriesData<MealsResponse>({ queryKey: trackingKeys.meals(babyId) });
  for (const [key, data] of snapshots) {
    if (data) queryClient.setQueryData(key, { items: [created, ...data.items] });
  }
  celebrateForNewMeal(babyId, context, celebrate);
}

/** Everything a new meal (or a failed try) can change: containers' servings,
 * a planned meal served, the meal lists, allergen progress and ratings. */
export function invalidateAfterNewMeal(queryClient: QueryClient, babyId: string | undefined): void {
  invalidatePlateQueries(queryClient);
  if (!babyId) return;
  void queryClient.invalidateQueries({ queryKey: trackingKeys.meals(babyId) });
  invalidateAllergenQueries(queryClient, babyId);
  void queryClient.invalidateQueries({ queryKey: trackingKeys.ratings(babyId) });
}

/** A save refused because its recipe lost a left-out ingredient on another
 * device: that recipe's ingredients are refetched (VERIFY-p3-c1 #6). */
export function refetchChangedRecipe(queryClient: QueryClient, error: unknown): void {
  const stale = staleLeaveOut(error);
  if (stale) void queryClient.invalidateQueries({ queryKey: catalogKeys.recipe(stale.recipeId) });
}

/** Storage and the meal plan, which every meal write can change: servings
 * taken or given back, a planned meal served or not. */
function invalidatePlateQueries(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ queryKey: ["storage"] });
  void queryClient.invalidateQueries({ queryKey: ["plan"] });
}

/**
 * Editing a meal never fires a celebration (only a fresh log does) but can
 * still change allergen exposure counts (a food left out, an item taken
 * off), so both the meal list and allergen progress are invalidated on
 * settle.
 */
export function useUpdateMeal(babyId: string | undefined, mealId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    // Ledger 1159g: one meal's saves go one at a time, so a Save made while
    // another waits (left the page, came back, saved again) confirms against
    // what that one wrote rather than the GET answer both waited on.
    ...(mealId ? { scope: { id: `meal:${mealId}` } } : {}),
    // Ledger 1159g: `held.meal` is the copy Edit built its form from while
    // the meal's GET stalled (1159b). It is sent only once that GET (the one
    // still out, else a new one) has answered with this same meal; a 404 or a
    // failure lands on the meal's query as the page's own answer. A meal that
    // changed since is the server's own 409 `meal_changed`, found before
    // sending. Done here, not in the form, so a Save waiting on that GET
    // still lands when the parent leaves the page, as any PATCH does: the
    // GET is watched until it answers, because query-core stops retrying a
    // GET nothing watches (the page gone) and drops it offline. What goes is
    // the form as it is then (`held.latest`): an edit made while it waited
    // goes too.
    mutationFn: async ({
      id,
      input,
      held,
    }: {
      id: string;
      input: UpdatePlateMealInput;
      held?: { meal: MealItem; latest: () => UpdatePlateMealInput };
    }) => {
      if (!held) return updateMeal(id, input);
      const queryKey = trackingKeys.meal(id);
      const queryFn = () => fetchMeal(id);
      const unwatch = new QueryObserver(queryClient, { queryKey, queryFn, gcTime: 0, enabled: false }).subscribe(() => {});
      let now: MealItem;
      try {
        now = await queryClient.fetchQuery({ queryKey, queryFn, gcTime: 0 });
      } finally {
        unwatch();
      }
      if (JSON.stringify(now) !== JSON.stringify(held.meal)) {
        throw new ApiError(409, "This meal was changed somewhere else.", { error: "meal_changed" });
      }
      return updateMeal(id, held.latest());
    },
    // An edit is not a new meal, so it never sends `meal_logged` — but it IS
    // a meal mutation that can fail, and the quality panel counts those.
    onError: (error) => {
      track("meal_save_failed", { via: mealViaFromLocation(), kind: failureKind(error), offline: isOffline() });
      refetchChangedRecipe(queryClient, error);
    },
    onSuccess: (updated: MealItem) => {
      // The save's own answer, which can carry new item ids (a heal
      // regroups an orphan, BUILD-2.0), so nothing edits from an older copy.
      queryClient.setQueryData(trackingKeys.meal(updated.id), updated);
      if (!babyId) return;
      const snapshots = queryClient.getQueriesData<MealsResponse>({ queryKey: trackingKeys.meals(babyId) });
      for (const [key, data] of snapshots) {
        if (!data) continue;
        queryClient.setQueryData(key, { items: data.items.map((item) => (item.id === updated.id ? updated : item)) });
      }
    },
    onSettled: () => {
      // Ledger 751/760: an edit that takes a container off the meal, or
      // changes its servings, moves servings in storage.
      invalidatePlateQueries(queryClient);
      if (!babyId) return;
      void queryClient.invalidateQueries({ queryKey: trackingKeys.meals(babyId) });
      invalidateAllergenQueries(queryClient, babyId);
      void queryClient.invalidateQueries({ queryKey: trackingKeys.ratings(babyId) });
    },
  });
}

/**
 * Deleting a meal (ledger 760; 785: the only way to reverse a serve). A served
 * meal's containers get their servings back server-side, so storage is
 * refreshed too. A 404 means the meal is already gone (a double tap, or a
 * delete elsewhere): that is the outcome asked for, so it is done,
 * not an error.
 */
export function useDeleteMeal(babyId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      deleteMeal(id).catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 404) return;
        throw error;
      }),
    onMutate: async (id) => {
      if (!babyId) return undefined;
      await queryClient.cancelQueries({ queryKey: trackingKeys.meals(babyId) });
      const snapshots = queryClient.getQueriesData<MealsResponse>({ queryKey: trackingKeys.meals(babyId) });
      for (const [key, data] of snapshots) {
        if (data) queryClient.setQueryData(key, { items: data.items.filter((item: MealItem) => item.id !== id) });
      }
      return { snapshots };
    },
    onError: (_error, _id, context) => {
      context?.snapshots.forEach(([key, data]) => {
        queryClient.setQueryData(key, data);
      });
    },
    onSettled: () => {
      invalidatePlateQueries(queryClient);
      if (!babyId) return;
      void queryClient.invalidateQueries({ queryKey: trackingKeys.meals(babyId) });
      invalidateAllergenQueries(queryClient, babyId);
      void queryClient.invalidateQueries({ queryKey: trackingKeys.ratings(babyId) });
    },
  });
}

export interface FavoriteToggleTarget {
  recipeId: string;
  title: string;
  minAgeMonths: number;
  ironFocus: boolean;
  vitaminCHigh: boolean;
  fiberHigh: boolean;
  allergens: string[];
}

export function useToggleFavorite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ target, favorited }: { target: FavoriteToggleTarget; favorited: boolean }) =>
      favorited ? deleteFavorite(target.recipeId) : putFavorite(target.recipeId),
    onMutate: async ({ target, favorited }) => {
      await queryClient.cancelQueries({ queryKey: trackingKeys.favorites });
      const previous = queryClient.getQueryData<FavoritesResponse>(trackingKeys.favorites);
      queryClient.setQueryData<FavoritesResponse>(trackingKeys.favorites, (current) => {
        const items = current?.items ?? [];
        if (favorited) {
          return { items: items.filter((item) => item.recipeId !== target.recipeId) };
        }
        const added: FavoriteItem = {
          recipeId: target.recipeId,
          title: target.title,
          minAgeMonths: target.minAgeMonths,
          ironFocus: target.ironFocus,
          vitaminCHigh: target.vitaminCHigh,
          fiberHigh: target.fiberHigh,
          allergens: target.allergens,
        };
        return { items: [added, ...items] };
      });
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(trackingKeys.favorites, context.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: trackingKeys.favorites });
    },
  });
}
