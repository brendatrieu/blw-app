import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { awaitingDetail } from "../lib/detailQuery.js";
import type { AgeStage, RecipeDetail } from "@blw/shared";
import { ageInMonths, formatExtraIngredient } from "@blw/shared";
import { useActiveBaby } from "../features/babies/useActiveBaby.js";
import { RatingHistory, RatingSummaryRow } from "../features/tracking/components/RatingHistory.js";
import { useDeleteCustomRecipe, useRecipe, useRecipePlanCount } from "../features/catalog/hooks.js";
import { AGE_STAGE_OPTIONS, stageForAge } from "../features/catalog/stage.js";
import { cookHref, shownVariant } from "../features/cook/cook.js";
import { BASIC_RECIPE_LABEL, isBasicRecipe } from "../features/catalog/basicRecipe.js";
import { Badge } from "../features/catalog/components/Badge.js";
import { AllergenChips } from "../features/catalog/components/AllergenChips.js";
import { DeletedMark } from "../features/catalog/components/DeletedMark.js";
import {
  RECIPES_TAB_PATH,
  allergenLabel,
  plannedMealsDeleteLine,
} from "../features/catalog/constants.js";
import { foodPlate, getExtraIngredientEmoji } from "../features/catalog/foodEmoji.js";
import { FoodPlate } from "../features/catalog/components/FoodPlate.js";
import { useIsFavorited, useToggleFavorite } from "../features/tracking/hooks.js";
import { BackButton } from "../components/ui/BackButton.js";
import { Button, ButtonLink } from "../components/ui/Button.js";
import { ConfirmDialog } from "../components/ui/ConfirmDialog.js";
import { SegmentedControl } from "../components/ui/SegmentedControl.js";
import { Skeleton } from "../components/ui/Skeleton.js";

interface FavoriteHeartProps {
  recipeId: string;
  title: string;
  minAgeMonths: number;
  ironFocus: boolean;
  vitaminCHigh: boolean;
  fiberHigh: boolean;
  allergens: string[];
}

function FavoriteHeart({
  recipeId,
  title,
  minAgeMonths,
  ironFocus,
  vitaminCHigh,
  fiberHigh,
  allergens,
}: FavoriteHeartProps) {
  const favorited = useIsFavorited(recipeId);
  const toggleFavorite = useToggleFavorite();

  return (
    <button
      type="button"
      aria-pressed={favorited}
      aria-label={favorited ? "Remove from favorites" : "Add to favorites"}
      disabled={toggleFavorite.isPending}
      onClick={() =>
        toggleFavorite.mutate({
          target: { recipeId, title, minAgeMonths, ironFocus, vitaminCHigh, fiberHigh, allergens },
          favorited,
        })
      }
      // The spring easing overshoots on the scale transition itself, so
      // toggling between the two scale values reads as a little heart-pop —
      // no keyframe needed, and it collapses to an instant swap for
      // reduced-motion users via motion-reduce:transition-none.
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-pill)] border px-3.5 py-1.5 text-sm font-medium transition-[transform,background-color,border-color,color] duration-[var(--duration-base)] ease-[var(--ease-spring)] motion-reduce:transition-none motion-reduce:scale-100 disabled:opacity-60 ${
        favorited
          ? "scale-105 border-transparent bg-[var(--color-apricot-soft)] text-[var(--color-text)]"
          : "scale-100 border-[var(--color-border)] bg-[var(--color-bg-elevated)] text-[var(--color-text)]"
      }`}
    >
      {/* Item 640: the heart is apricot. On the soft chip the graphic shade is
          2.55:1, so the filled heart takes the darker apricot text shade (3.85:1). */}
      <span aria-hidden="true" className={`text-base leading-none ${favorited ? "text-[var(--color-apricot-text)]" : ""}`}>
        {favorited ? "♥" : "♡"}
      </span>
      {favorited ? "Favorited" : "Favorite"}
    </button>
  );
}

interface CustomRecipeActionsProps {
  recipe: Pick<RecipeDetail, "id" | "title">;
}

/**
 * Edit + Delete for a recipe the parent owns (item 212). Delete only asks
 * (item 599): a `ConfirmDialog` says what goes, and nothing is deleted until
 * its red button is tapped.
 *
 * Nothing blocks the delete (ledger 957). The question is short (ledger
 * 967): the planned meals that lose the recipe (ledger 937, read fresh
 * while it is open, only when there are some), then "This cannot be
 * undone." The logged meals and storage items that keep it, marked
 * "(deleted)", go unsaid, and favorites go with it without a word. Offline
 * or failed, only the last line shows, and Delete still works.
 *
 * Exported so a handler test can drive it as a plain function.
 */
export function CustomRecipeActions({ recipe }: CustomRecipeActionsProps) {
  const [asking, setAsking] = useState(false);
  const navigate = useNavigate();
  const deleteRecipe = useDeleteCustomRecipe();
  const counts = useRecipePlanCount(recipe.id, asking).data;
  const planLine = plannedMealsDeleteLine(counts?.plannedMealCount);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <ButtonLink to={`/recipes/${recipe.id}/edit`} variant="secondary" size="sm">
        Edit
      </ButtonLink>
      <Button type="button" variant="danger-quiet" size="sm" onClick={() => setAsking(true)}>
        Delete
      </Button>
      <ConfirmDialog
        open={asking}
        onClose={() => setAsking(false)}
        title={`Delete ${recipe.title}?`}
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        pending={deleteRecipe.isPending}
        onConfirm={() =>
          deleteRecipe.mutate(recipe.id, {
            onSuccess: () => navigate(RECIPES_TAB_PATH, { replace: true }),
          })
        }
        error={deleteRecipe.isError ? "Couldn't delete that — try again." : undefined}
      >
        {planLine ? <p>{planLine}</p> : null}
        <p>This cannot be undone.</p>
      </ConfirmDialog>
    </div>
  );
}

const INGREDIENT_ROW =
  "app-card flex items-center gap-2 rounded-[var(--radius-md)] border px-3 py-2 text-sm text-[var(--color-text)]";

/**
 * The recipe's ingredient rows, also cook mode's "You'll need" (ledger 1095).
 * There `linked` is false: the same rows, but a tap mid-cook never leaves.
 */
export function IngredientList({
  recipe,
  linked = true,
}: {
  recipe: Pick<RecipeDetail, "ingredients" | "extraIngredients">;
  linked?: boolean;
}) {
  return (
    <ul className="flex flex-col gap-1.5">
      {/* The whole row is the link to the food's page, so nothing inside
          it may be interactive. A custom ingredient's own emoji wins over
          the slug map (item 212); `quantityNote` is "" when the parent
          gave no amount, so the dash is dropped with it. */}
      {recipe.ingredients.map((ingredient) => {
        const row = (
          <>
            <FoodPlate {...foodPlate({ slug: ingredient.foodSlug, emoji: ingredient.foodEmoji })} size={32} />
            <span className="flex-1">
              <span className="font-medium">{ingredient.foodName}</span>
              <DeletedMark deleted={ingredient.deleted} />
              {ingredient.quantityNote ? (
                <span className="text-[var(--color-text-muted)]"> — {ingredient.quantityNote}</span>
              ) : null}
            </span>
            {/* Item 334: which INGREDIENT brought the allergen the header
                badges the whole dish with — "this recipe contains fish"
                is not the same answer as "the salmon is the fish". Badges
                are plain spans, so the row stays a single link. */}
            <AllergenChips allergens={ingredient.allergens} />
          </>
        );
        return (
          <li key={ingredient.foodId}>
            {linked ? (
              <Link to={`/foods/${ingredient.foodSlug}`} className={INGREDIENT_ROW}>
                {row}
              </Link>
            ) : (
              <div className={INGREDIENT_ROW}>{row}</div>
            )}
          </li>
        );
      })}
      {/* An extra reads as "a drizzle of olive oil" — quantity first,
          name after, and the name alone when no quantity was given
          (item 299). The whole row is already in the muted tone a real
          ingredient's quantity note gets, so the quantity needs no
          styling of its own; `formatExtraIngredient` is shared with the
          AI recipe tool so the two can never word it differently. */}
      {recipe.extraIngredients.map((extra, index) => (
        <li
          key={`${index}-${extra.name}`}
          className="app-card flex items-center gap-2 rounded-[var(--radius-md)] border px-3 py-2 text-sm text-[var(--color-text-muted)]"
        >
          <FoodPlate emoji={getExtraIngredientEmoji(extra.name)} tint="neutral" size={32} />
          {formatExtraIngredient(extra)}
        </li>
      ))}
    </ul>
  );
}

/**
 * Ledger 1094: opens cook mode for exactly the steps on screen (the stage
 * shown, or a custom recipe's own). The page renders it only when there are
 * steps, and not on a deleted recipe's read-only page.
 */
function StartCooking({ href }: { href: string }) {
  return (
    <ButtonLink to={href} variant="secondary" size="lg" className="w-full">
      <svg aria-hidden="true" viewBox="0 0 24 24" width={18} height={18} fill="currentColor">
        <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />
      </svg>
      Start cooking
    </ButtonLink>
  );
}

/**
 * What a deleted recipe's page shows instead of Log meal / Add to storage
 * (ledger 957, as a deleted food's page does, ledger 543): the page is
 * read-only — no Favorite, Edit or Delete either. It is reached only from
 * an old link: the meals and storage items that name it stay. There is no
 * Restore (chair: YAGNI), so the notice is just the one line.
 */
export function DeletedRecipeNotice() {
  return (
    <p className="rounded-[var(--radius-lg)] bg-[var(--color-bg-inset)] p-4 text-sm text-[var(--color-text)]">
      You deleted this recipe.
    </p>
  );
}

export function RecipeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const recipeQuery = useRecipe(id);
  const { data: recipe, isError } = recipeQuery;
  const { activeBaby, isLoading: isBabyLoading } = useActiveBaby();
  const [activeStage, setActiveStage] = useState<AgeStage>("6");
  const userPickedStage = useRef(false);

  // Sync the initial stage to the active baby's age once that data resolves,
  // but only until the user taps a tab themselves.
  useEffect(() => {
    if (userPickedStage.current || isBabyLoading) return;
    const stage = stageForAge(activeBaby ? ageInMonths(activeBaby.birthDate) : null);
    setActiveStage(stage);
  }, [activeBaby, isBabyLoading]);

  if (awaitingDetail(recipeQuery, Boolean(recipe))) {
    return (
      <div className="flex flex-col gap-5 p-4">
        <BackButton fallback={RECIPES_TAB_PATH} />
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-24 w-full rounded-[var(--radius-lg)]" />
        <Skeleton className="h-40 w-full rounded-[var(--radius-lg)]" />
      </div>
    );
  }
  if (isError || !recipe) {
    return (
      <div className="flex flex-col gap-3 p-4">
        <BackButton fallback={RECIPES_TAB_PATH} />
        <p className="text-sm text-[var(--color-danger)]">Couldn't find that recipe.</p>
      </div>
    );
  }

  // The stage the parent (or their baby's age) asked for is a REQUEST — a
  // recipe need not carry all three. One that starts at 9 months has no "6",
  // so "6" here resolves to "9", and the tab strip highlights whatever this
  // resolves to rather than the raw request: the highlighted tab and the prep
  // below it must always name the same stage.
  const { stage: resolvedStage, variant: activeVariant } = shownVariant(recipe, activeStage);
  /** A custom recipe's single set of steps — empty when the parent wrote none. */
  const customSteps = recipe.variants[0]?.steps ?? [];
  // Ledger 1094: only for steps on screen, and not on a deleted recipe's read-only page.
  const startCooking =
    !recipe.deletedAt && (activeVariant?.steps.length ?? 0) > 0 ? (
      <StartCooking href={cookHref(recipe, resolvedStage)} />
    ) : null;

  return (
    <div className="flex flex-col gap-[18px] p-4">
      <div className="flex flex-col gap-2">
        {/* The recipe has no PageHeader of its own, so this row IS the
            header; the chevron portals into the app header's slot (item 654).
            It wraps so a long 34px title keeps the full width and the
            Favorite pill drops under it, instead of the title stacking a word
            per line. */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1">
            <BackButton fallback={RECIPES_TAB_PATH} />
            <h1 className="font-display min-w-0 text-[var(--color-text)]">{recipe.title}</h1>
          </div>
          {/* A deleted recipe can't be favorited (ledger 957). */}
          {!recipe.deletedAt && (
            <FavoriteHeart
              recipeId={recipe.id}
              title={recipe.title}
              minAgeMonths={recipe.minAgeMonths}
              ironFocus={recipe.ironFocus}
              vitaminCHigh={recipe.vitaminCHigh}
              fiberHigh={recipe.fiberHigh}
              allergens={recipe.allergens}
            />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {/* 0 minutes isn't "instant", it's "the parent didn't say" — the
              badge is dropped rather than claiming a prep time (item 212). */}
          {recipe.prepMinutes > 0 && <Badge tone="outline">{recipe.prepMinutes} min prep</Badge>}
          {recipe.ironFocus && <Badge tone="nutrient">Iron focus</Badge>}
          {recipe.vitaminCHigh && <Badge tone="nutrient">Vit C</Badge>}
          {recipe.fiberHigh && <Badge tone="nutrient">Fiber</Badge>}
          <Badge tone="outline">{recipe.minAgeMonths}m+</Badge>
          {/* Derived from the ingredient list, not stored (item 255). */}
          {isBasicRecipe(recipe.ingredients.length) && <Badge tone="outline">{BASIC_RECIPE_LABEL}</Badge>}
          {recipe.isCustom && <Badge tone="outline">Custom</Badge>}
          <AllergenChips allergens={recipe.allergens} />
        </div>
        {/* Item 585: a subtitle under the badges; the graph is at the bottom. */}
        <RatingSummaryRow target={{ recipeId: recipe.id }} />
      </div>

      {/* The same pair Home offers, in the same order and the same variants
          (item 283): logging what the baby ate and stashing what you cooked
          are the two things you do from a recipe, and neither is a
          sub-action of the other. Both are plain links carrying the recipe
          id — the full forms live at the other end. */}
      {recipe.deletedAt ? (
        <DeletedRecipeNotice />
      ) : (
        <div className="flex items-center gap-2">
          <ButtonLink to={`/log-meal?recipe=${recipe.id}`} size="lg" className="flex-1">
            Log meal
          </ButtonLink>
          <ButtonLink to={`/storage/add?recipe=${recipe.id}`} variant="tonal" size="lg" className="flex-1">
            Add to storage
          </ButtonLink>
        </div>
      )}

      <section className="flex flex-col gap-2.5">
        <h2 className="font-h2 text-[var(--color-text)]">Ingredients</h2>
        <IngredientList recipe={recipe} />
      </section>

      {/* Item 334 follow-up: the ingredient rows say WHICH food brought an
          allergen, but a parent skimming straight to prep steps never saw
          that the dish carries one at all. One line, above the steps so it
          shows on every age tab and for a custom recipe's own Steps
          section — same role="note" callout SafetyPage uses, labelled
          through the shared allergenLabel helper so the wording can never
          drift from the badges above. */}
      {recipe.allergens.length > 0 && (
        <div
          role="note"
          className="flex gap-2 rounded-lg border border-[var(--color-callout-border)] bg-[var(--color-callout-bg)] p-3"
        >
          <span aria-hidden="true" className="text-base leading-none text-[var(--color-callout-icon)]">
            {"⚠️"}
          </span>
          <p className="text-sm text-[var(--color-text)]">
            {recipe.allergens.length === 1 ? "Contains a common allergen: " : "Contains common allergens: "}
            {recipe.allergens.map(allergenLabel).join(", ")}.{" "}
            <Link to="/safety/allergen-introduction" className="font-medium text-[var(--color-accent)] underline">
              Learn more
            </Link>
          </p>
        </div>
      )}

      {recipe.isCustom ? (
        // A custom recipe carries exactly ONE variant (item 203): the parent
        // wrote one set of steps, so age tabs would be three tabs where two
        // are always empty. Its textureNote is "" and is skipped entirely.
        //
        // Steps are optional (item 240), and the variant row exists either
        // way — so the section is driven by whether there are any steps, not
        // by whether there is a variant. No steps, no heading and no empty
        // box: an ingredients-only recipe is a complete recipe.
        customSteps.length > 0 ? (
          <section className="flex flex-col gap-2.5">
            <h2 className="font-h2 text-[var(--color-text)]">Steps</h2>
            {startCooking}
            <div className="app-card flex flex-col gap-2 rounded-[var(--radius-lg)] border p-3">
              <ol className="flex flex-col gap-1.5 text-sm text-[var(--color-text)]">
                {customSteps.map((step, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="font-medium text-[var(--color-accent)]">{i + 1}.</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        ) : null
      ) : (
      <section className="flex flex-col gap-2">
        {/* Item 702: the food page's full-width age bar; a stage this
            recipe has no prep for is dimmed and can't be picked. */}
        {resolvedStage && (
          <SegmentedControl
            aria-label="Age"
            options={AGE_STAGE_OPTIONS.map((stage) => ({
              ...stage,
              disabled: !recipe.variants.some((v) => v.ageStage === stage.value),
            }))}
            value={resolvedStage}
            onChange={(stage) => {
              userPickedStage.current = true;
              setActiveStage(stage);
            }}
          />
        )}

        {startCooking}

        {activeVariant && (
          <div className="app-card flex flex-col gap-2 rounded-[var(--radius-lg)] border p-3">
            <p className="text-xs font-medium text-[var(--color-text-muted)]">{activeVariant.textureNote}</p>
            <ol className="flex flex-col gap-1.5 text-sm text-[var(--color-text)]">
              {activeVariant.steps.map((step, i) => (
                <li key={i} className="flex gap-2">
                  <span className="font-medium text-[var(--color-accent)]">{i + 1}.</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>
      )}

      {recipe.notes && (
        <section className="flex flex-col gap-2.5">
          <h2 className="font-h2 text-[var(--color-text)]">Notes</h2>
          <p className="text-sm whitespace-pre-line text-[var(--color-text)]">{recipe.notes}</p>
        </section>
      )}

      <RatingHistory target={{ recipeId: recipe.id }} name={recipe.title} />

      {recipe.isCustom && !recipe.deletedAt && <CustomRecipeActions recipe={recipe} />}
    </div>
  );
}
