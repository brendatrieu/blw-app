import { useState, type ReactNode } from "react";
import { Button } from "../../components/ui/Button.js";
import { CloseGlyph, ICON_BUTTON_CLASSES } from "../../components/ui/iconButton.js";
import { Skeleton } from "../../components/ui/Skeleton.js";
import { StarRating } from "../../components/ui/StarRating.js";
import { DeletedMark, FoodNames } from "../catalog/components/DeletedMark.js";
import { FoodPlate } from "../catalog/components/FoodPlate.js";
import { foodPlate, type Plate } from "../catalog/foodEmoji.js";
import { useRecipe } from "../catalog/hooks.js";
import { LOCATION_LABEL, servePartHint } from "../storage/format.js";
import {
  RECIPE_PLATE,
  entryKey,
  goneLine,
  partId,
  partPlates,
  planningFlagLine,
  ranOut,
  shortOf,
  type ContainerEntry,
  type ContainerPart,
  type FoodEntry,
  type PlateAction,
  type PlateEntry,
  type PlateFoodRef,
  type PlanWhen,
  type RecipeEntry,
} from "./plate.js";

/** One item's card (CD boards): the card glass (ledger 1083), 20px corners. A
 * size container, so its star line can drop below the plate when the name
 * column is too narrow for five 44px stars (ratings A at 320, round 3). */
const ITEM =
  "@container app-card rounded-[var(--radius-lg)] border py-2 pr-2 pl-3";
const TITLE = "font-semibold leading-[1.3] break-words text-[var(--color-text)]";
const DETAIL = "text-[13px] leading-[1.35] text-[var(--color-text-muted)]";
const FOCUS_RING =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]";
const STEP_BUTTON =
  "flex h-11 w-11 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] text-sm font-medium text-[var(--color-text)] disabled:opacity-60";
const REMOVE_BUTTON = `${ICON_BUTTON_CLASSES} text-[var(--color-text-muted)]`;
/** A container's caution line under its title (CD-Serve-Ran-Out), at the row's left edge under the food icon, as is its Add to storage (ledger 1177a). */
const RUN_OUT_LINE =
  "mt-2 flex gap-2 rounded-[10px] bg-[var(--color-caution-soft)] px-2 py-1.5 text-[13px] leading-[1.35] text-[var(--color-caution-soft-text)]";

const Name = ({ food }: { food: Pick<PlateFoodRef, "name" | "deleted"> }) => (
  <>
    {food.name}
    <DeletedMark deleted={food.deleted} />
  </>
);

interface RowProps<E extends PlateEntry> {
  entry: E;
  dispatch: (action: PlateAction) => void;
  disabled?: boolean;
  /** Plan a meal (CD-Plan-Meal): no stars until it is served, and a
   * container is only planned, so nothing has "run out" of it yet. */
  planning?: boolean;
  /** Plan a meal's day and time, for a container's flag line (ledger 971). */
  planWhen?: PlanWhen | undefined;
  /** CD-Ran-Out-Add: a run-out container's "Add to storage" (a new batch
   * takes its place). Absent, the row offers only ×. */
  onAddToStorage?: ((entry: ContainerEntry) => void) | undefined;
  /** The add waits offline, like every write (SPEC §4.4). */
  offline?: boolean;
  /** Told when a recipe's Ingredients opens and closes (Edit meal holds its
   * form while it is open, ledger 1159g). */
  onOpenChange?: ((open: boolean) => void) | undefined;
}

/**
 * One item on the plate (plan SPEC §5): a fresh food, a fresh recipe (with
 * its "Ingredients" to leave some out), or a container from storage (its
 * servings and a star line per food or recipe it holds). Every change goes
 * through `dispatch`, the plate reducer's. Planning drops the stars.
 */
export function PlateItemRow(props: RowProps<PlateEntry>) {
  const { entry } = props;
  if (entry.kind === "food") return <FoodItemRow {...props} entry={entry} />;
  if (entry.kind === "recipe") return <RecipeItemRow {...props} entry={entry} />;
  return <ContainerItemRow {...props} entry={entry} />;
}

interface FreshItemProps {
  plate: Plate;
  name: ReactNode;
  /** The item's plain name, for "Rating for …" and "Remove …". */
  label: string;
  detail?: ReactNode;
  rating: number | null;
  /** Absent while planning: no stars. */
  onRate?: ((rating: number | null) => void) | undefined;
  onRemove: () => void;
  disabled: boolean | undefined;
  children?: ReactNode;
}

/**
 * A fresh item's frame (ratings A, CD-Log-Meal): the 40px plate, the name
 * with its stars right under it, and × at the right. Where the name column
 * is narrower than the stars (under 375 wide), the star line moves below the
 * plate and starts at the item's left edge. Without stars, the name sits
 * centred beside the plate.
 */
function FreshItem({ plate, name, label, detail, rating, onRate, onRemove, disabled, children }: FreshItemProps) {
  return (
    <li className={ITEM}>
      <div className={`grid grid-cols-[40px_minmax(0,1fr)_44px] ${onRate ? "items-start" : "items-center"} gap-x-3`}>
        <FoodPlate {...plate} size={40} className="row-span-2 @max-[319px]:row-span-1" />
        <div className={`min-w-0 ${onRate ? "pt-0.5" : ""}`}>
          <p className={TITLE}>{name}</p>
          {detail}
        </div>
        <button
          type="button"
          aria-label={`Remove ${label}`}
          disabled={disabled}
          onClick={onRemove}
          className={`${REMOVE_BUTTON} row-span-2 @max-[319px]:row-span-1`}
        >
          <CloseGlyph />
        </button>
        {/* -9px: the first star's glyph, not its 44px box, lines up with the name. */}
        {onRate && (
          <div className="col-start-2 -ml-[9px] @max-[319px]:col-span-3 @max-[319px]:col-start-1">
            <StarRating label={`Rating for ${label}`} value={rating} onChange={onRate} disabled={disabled} />
          </div>
        )}
      </div>
      {children}
    </li>
  );
}

export function FoodItemRow({ entry, dispatch, disabled, planning }: RowProps<FoodEntry>) {
  const key = entryKey(entry);
  return (
    <FreshItem
      plate={foodPlate(entry.food)}
      name={<Name food={entry.food} />}
      label={entry.food.name}
      rating={entry.rating}
      onRate={planning ? undefined : (rating) => dispatch({ type: "rate", key, rating })}
      onRemove={() => dispatch({ type: "remove", key })}
      disabled={disabled}
    />
  );
}

/**
 * A fresh recipe (CD-Leave-Out): "Left out: …" once something is unticked,
 * and "Ingredients", which opens the recipe's current ingredients as ticks.
 * They load on the first opening (the recipe detail's cache). A saved item
 * rebuilt from a meal logged before the plate (`inferred`) offers no
 * Ingredients: it cannot tell what was left out from what the recipe gained
 * since, so ticks would claim foods the baby never had (chair 2026-10-26).
 */
export function RecipeItemRow({ entry, dispatch, disabled, planning, onOpenChange }: RowProps<RecipeEntry>) {
  const [open, setOpen] = useState(false);
  const detail = useRecipe(open ? entry.recipe.id : undefined);
  const key = entryKey(entry);
  const { title } = entry.recipe;
  const panelId = `ingredients-${entry.recipe.id}`;
  const leftOut = new Set(entry.leftOut.map((food) => food.id));
  const ingredients = (detail.data?.ingredients ?? [])
    .map((ingredient): PlateFoodRef => ({
      id: ingredient.foodId,
      slug: ingredient.foodSlug,
      name: ingredient.foodName,
      emoji: ingredient.foodEmoji,
      deleted: ingredient.deleted,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <FreshItem
      plate={RECIPE_PLATE}
      // A recipe deleted since this meal was logged stays, marked (ledger 957).
      name={<Name food={{ name: title, deleted: entry.recipe.deleted }} />}
      label={title}
      rating={entry.rating}
      onRate={planning ? undefined : (rating) => dispatch({ type: "rate", key, rating })}
      onRemove={() => dispatch({ type: "remove", key })}
      disabled={disabled}
      detail={
        !entry.inferred && (
        <div className={`flex min-h-5 flex-wrap items-center ${DETAIL}`}>
          {entry.leftOut.length > 0 && (
            <>
              <span className="font-semibold text-[var(--color-apricot-text)]">
                Left out: <FoodNames foods={entry.leftOut} />
              </span>
              <span aria-hidden="true" className="mx-1.5">
                ·
              </span>
            </>
          )}
          {/* The 44px box reaches up over the name (plain text) and is
              painted under the stars below, so it never takes their taps. */}
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => {
              setOpen(!open);
              onOpenChange?.(!open);
            }}
            className={`-mt-3.5 -mb-2.5 inline-flex min-h-11 items-center gap-[3px] rounded-[var(--radius-sm)] font-bold text-[var(--color-accent)] ${FOCUS_RING}`}
          >
            <span className="leading-4">Ingredients</span>
            <svg
              aria-hidden="true"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={open ? "rotate-180" : undefined}
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
        </div>
        )
      }
    >
      {open && (
        <div
          id={panelId}
          className="mt-1.5 mr-1 mb-1 ml-[52px] rounded-[var(--radius-md)] bg-[var(--color-bg-inset)] px-3 pt-2 pb-1"
        >
          <p id={`${panelId}-hint`} className="mb-0.5 text-[13px] text-[var(--color-text-muted)]">
            Untick anything you left out this time.
          </p>
          {detail.isError ? (
            <p className="py-2 text-[13px] text-[var(--color-text-muted)]">Couldn't load the ingredients.</p>
          ) : !detail.data ? (
            <Skeleton className="my-3 h-5 w-2/3" />
          ) : (
            <ul aria-label={`Ingredients of ${title}`} aria-describedby={`${panelId}-hint`} className="flex flex-col">
              {ingredients.map((food) => {
                const out = leftOut.has(food.id);
                return (
                  <li key={food.id} className="border-t border-[var(--color-divider)] first:border-t-0">
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
                      <input
                        type="checkbox"
                        checked={!out}
                        disabled={disabled}
                        onChange={() =>
                          dispatch({ type: "toggleLeftOut", key, food, ingredientIds: ingredients.map(({ id }) => id) })
                        }
                        className="size-6 shrink-0 accent-[var(--color-accent)]"
                      />
                      <span
                        className={out ? "text-[var(--color-text-muted)] line-through" : "text-[var(--color-text)]"}
                      >
                        <Name food={food} />
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </FreshItem>
  );
}

/** The overlapped pair's disc size per outer size, and the emoji size the
 * plan card's small discs draw (CD-Plan-Day: 12px on 24, 9px on 17; below
 * FoodPlate's 14px floor, which would spill out of them). */
const ITEM_PLATE = {
  40: { box: "size-10", inner: 28, font: undefined, innerFont: undefined },
  36: { box: "size-9", inner: 25, font: undefined, innerFont: undefined },
  32: { box: "size-8", inner: 22, font: undefined, innerFont: 12 },
  28: { box: "size-7", inner: 20, font: undefined, innerFont: undefined },
  24: { box: "size-6", inner: 17, font: 12, innerFont: 9 },
} as const;

/** An item's mark: one plate, or a container's first two foods overlapped
 * as on the boards (40px on the plate, 36px on Home's
 * Up next, 32px in Copy to…, 28px in the Food log, 24px on the meal plan). */
export function ItemPlate({ plates, size, className = "" }: { plates: readonly Plate[]; size: keyof typeof ITEM_PLATE; className?: string }) {
  const [first = RECIPE_PLATE, second] = plates;
  const { box, inner, font, innerFont } = ITEM_PLATE[size];
  if (!second) return <FoodPlate {...first} size={size} className={className} style={font ? { fontSize: font } : undefined} />;
  const style = innerFont ? { fontSize: innerFont } : undefined;
  return (
    <span aria-hidden="true" className={`relative block shrink-0 ${box} ${className}`}>
      <FoodPlate {...first} size={inner} className="absolute top-0 left-0" style={style} />
      <FoodPlate {...second} size={inner} className="absolute right-0 bottom-0 ring-2 ring-[var(--color-bg-elevated)]" style={style} />
    </span>
  );
}

const partLabel = (part: ContainerPart) => (part.kind === "food" ? part.food.name : part.recipe.title);

/** The warning triangle of the run-out lines (CD-Serve-Ran-Out). */
export function WarningGlyph() {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="mt-px shrink-0"
    >
      <path d="M12 3.5 2.8 19.5h18.4z" />
      <path d="M12 10v4.2" />
      <circle cx="12" cy="17" r=".5" fill="currentColor" />
    </svg>
  );
}

/**
 * A container (CD-Serve-From-Storage): plate, title over where it is and
 * what is left, the servings stepper, then its stars: right under the title
 * when it holds one thing, else a line per food or recipe (plate, name,
 * stars), as CD-Log-Meal draws them. Every container gets × at the right
 * end, as foods and recipes do (ledger 980): on a saved meal it puts the
 * servings back (chair decision, SPEC §5); one new to the plate is simply not
 * sent. One served before servings were recorded gets × only. One that has
 * run out (`ranOut`, CD-Serve-Ran-Out) gets × and its flag instead of a
 * stepper and stars, and "Add to storage" for a new batch (CD-Ran-Out-Add). The stepper
 * stays between 1 and what the container can give (the reducer clamps, as
 * Serve always did); a planned one with less left than planned says so.
 * Laid out on FreshItem's grid (ledger 985): × is always the last 44px
 * column of the first line, where foods and recipes have theirs. The stepper
 * sits beside it while the title keeps 7rem; narrower, the stepper alone
 * drops under the name, where a food's stars go.
 */
export function ContainerItemRow({ entry, dispatch, disabled, planning, planWhen, onAddToStorage, offline }: RowProps<ContainerEntry>) {
  const key = entryKey(entry);
  const out = !planning && ranOut(entry);
  const gone = goneLine(entry, Boolean(planning));
  const planLine = planning ? planningFlagLine(entry, planWhen) : null;
  const short = planning ? null : shortOf(entry);
  const servings = out ? null : entry.servings;
  const { title } = entry;
  const stars = (part: ContainerPart) => (
    <StarRating
      label={`Rating for ${partLabel(part)}`}
      value={part.rating}
      onChange={(rating) => dispatch({ type: "rate", key, partId: partId(part), rating })}
      disabled={disabled}
    />
  );
  const [only] = entry.parts;

  return (
    <li className={ITEM}>
      <div className="grid grid-cols-[40px_minmax(0,1fr)_44px] items-start gap-x-3">
        <ItemPlate plates={partPlates(entry.parts)} size={40} className="mt-0.5" />
        <div className="flex flex-wrap items-center gap-x-3">
          <div className="flex min-h-11 grow basis-28 flex-col justify-center">
            <p className={TITLE}>{title}</p>
            <p className={DETAIL}>
              {entry.container ? (gone ? LOCATION_LABEL[entry.container.location] : servePartHint(entry.container)) : "From storage"}
            </p>
          </div>
          {servings !== null && (
            <div className="flex shrink-0 items-center gap-1.5" role="group" aria-label={`Servings: ${title}`}>
              <button
                type="button"
                aria-label="Decrease servings"
                disabled={disabled}
                onClick={() => dispatch({ type: "servings", key, servings: servings - 1 })}
                className={STEP_BUTTON}
              >
                −
              </button>
              <span
                aria-live="polite"
                className="min-w-6 text-center text-sm font-medium tabular-nums text-[var(--color-text)]"
              >
                {servings}
              </span>
              <button
                type="button"
                aria-label="Increase servings"
                disabled={disabled}
                onClick={() => dispatch({ type: "servings", key, servings: servings + 1 })}
                className={STEP_BUTTON}
              >
                +
              </button>
            </div>
          )}
        </div>
        <button
          type="button"
          aria-label={`Remove ${title}`}
          disabled={disabled}
          onClick={() => dispatch({ type: "remove", key })}
          className={REMOVE_BUTTON}
        >
          <CloseGlyph />
        </button>
      </div>
      {short !== null && (
        <p className={RUN_OUT_LINE}>
          <WarningGlyph />
          Only {short} left.
        </p>
      )}
      {planning ? (
        planLine && (
          <p className={RUN_OUT_LINE}>
            <WarningGlyph />
            {planLine}
          </p>
        )
      ) : out ? (
        <>
          <p className={RUN_OUT_LINE}>
            <WarningGlyph />
            {`${gone ?? "None left."} Add a new batch or remove it.`}
          </p>
          {onAddToStorage && (
            <Button
              type="button"
              variant="tonal"
              aria-label={`Add to storage: ${title}`}
              aria-describedby={offline ? "plate-offline" : undefined}
              disabled={disabled || offline}
              onClick={() => onAddToStorage(entry)}
              className="mt-2 mb-1"
            >
              Add to storage
            </Button>
          )}
        </>
      ) : entry.parts.length === 1 && only ? (
        <div className="mt-0.5 ml-[43px]">{stars(only)}</div>
      ) : (
        <div className="mt-0.5">
          {entry.parts.map((part) => (
            <div key={partId(part)} className="mt-1 flex items-start gap-3">
              <span className="flex w-10 shrink-0 justify-center">
                <FoodPlate {...(part.kind === "food" ? foodPlate(part.food) : RECIPE_PLATE)} size={24} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm leading-6 font-semibold break-words text-[var(--color-text)]">
                  <Name food={part.kind === "food" ? part.food : { name: part.recipe.title, deleted: part.recipe.deleted }} />
                </p>
                <div className="-mt-0.5 -ml-[9px]">{stars(part)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </li>
  );
}
