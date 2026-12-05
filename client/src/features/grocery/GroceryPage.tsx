import { useEffect, useState } from "react";
import { localDate } from "@blw/shared";
import { BackButton } from "../../components/ui/BackButton.js";
import { Badge } from "../../components/ui/Badge.js";
import { ButtonLink } from "../../components/ui/Button.js";
import { CARD_ROW_DIVIDER, Card } from "../../components/ui/Card.js";
import { EmptyState } from "../../components/ui/EmptyState.js";
import { PageHeader } from "../../components/ui/PageHeader.js";
import { SkeletonList } from "../../components/ui/Skeleton.js";
import { useActiveBaby } from "../babies/useActiveBaby.js";
import { FoodPlate } from "../catalog/components/FoodPlate.js";
import { foodPlate, getExtraIngredientEmoji } from "../catalog/foodEmoji.js";
import { useGroceryList } from "../plan/hooks.js";
import { PLAN_PILL } from "../plan/PlanPage.js";
import { addDays, deviceTimeZone } from "../plan/plan.js";
import {
  groceryCards,
  keepTicks,
  plannedLabel,
  rangeLabel,
  rowKeys,
  selectAll,
  selectAllState,
  shareText,
  toggleTick,
  type GroceryRow,
  type Ticks,
} from "./grocery.js";
import { loadTicks, saveTicks } from "./ticks.js";

const MUTED = "text-[13px] leading-[1.3] text-[var(--color-text-muted)]";
/** The rows' checkbox; Select all wears the same. */
const CHECKBOX = "size-6 shrink-0 accent-[var(--color-accent)]";

function ShareGlyph() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </svg>
  );
}

/** One tickable row: the whole row is the checkbox's label (AddMoreSheet's PickRow). */
export function GroceryRowItem({ row, checked, onToggle }: { row: GroceryRow; checked: boolean; onToggle: () => void }) {
  const plate = row.icon.kind === "food" ? foodPlate(row.icon.food) : { emoji: getExtraIngredientEmoji(row.icon.name), tint: "neutral" as const };
  const detail = row.times > 1 ? plannedLabel(row.times) : row.note;
  return (
    <li className={`relative ${CARD_ROW_DIVIDER}`}>
      <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3.5 py-1.5">
        <input type="checkbox" checked={checked} onChange={onToggle} className={CHECKBOX} />
        <FoodPlate {...plate} size={28} />
        <span className="flex min-w-0 flex-col">
          <span className={`text-[15px] leading-[1.3] font-semibold break-words ${checked ? "text-[var(--color-text-muted)] line-through" : "text-[var(--color-text)]"}`}>
            {row.name}
          </span>
          {detail ? <span className={`${MUTED} break-words`}>{detail}</span> : null}
        </span>
      </label>
    </li>
  );
}

/**
 * Ledger 1171: the grocery list, from the Meal Plan's week row. Every planned
 * meal from today through today + 6 that is not served, by recipe, then the
 * foods on their own (the server's list). A tick strikes its row in place and
 * stays on this phone (./ticks.ts) for 7 days, or until the row leaves the
 * list. Select all ticks or unticks every row; Share list sends the rest.
 */
export function GroceryPage() {
  const { activeBaby, isLoading: babyLoading } = useActiveBaby();
  const babyId = activeBaby?.id;
  const today = localDate(new Date(), deviceTimeZone());
  const grocery = useGroceryList(babyId, today);
  const cards = grocery.data ? groceryCards(grocery.data) : [];
  const keys = rowKeys(cards);

  const [saved, setSaved] = useState<{ babyId: string; ticks: Ticks } | null>(null);
  const [copied, setCopied] = useState(false);
  const stored: Ticks = !babyId ? {} : saved?.babyId === babyId ? saved.ticks : loadTicks(babyId);
  // What the rows show: ticks of rows on the list, made in the last 7 days.
  const shown = keepTicks(stored, keys, Date.now());
  // Storage forgets the others only once the server has answered on this
  // visit: never from a list still loading, restored from the cache, or
  // kept after a failed refetch. "idle", not !isFetching: a refetch waiting
  // for the network is "paused", which isFetching does not count (and a
  // restore landing after mount copies the saved fetch count, so
  // isFetchedAfterMount alone would read true for a restored list).
  const answered = grocery.isSuccess && grocery.isFetchedAfterMount && grocery.fetchStatus === "idle";
  const forget = answered && Object.keys(shown).length !== Object.keys(stored).length;
  const write = (ticks: Ticks) => {
    if (!babyId) return;
    setSaved({ babyId, ticks });
    saveTicks(babyId, ticks);
  };
  useEffect(() => {
    if (forget) write(shown);
  });

  const state = selectAllState(keys, shown);
  const share = async () => {
    if (!grocery.data) return;
    const text = shareText(grocery.data, shown);
    setCopied(false);
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "Grocery list", text });
        return;
      } catch (error) {
        // Closed without sharing: nothing to say. Any other failure copies instead.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex flex-col gap-2 p-4">
      <PageHeader
        title="Grocery list"
        leading={<BackButton fallback="/plan" />}
        action={
          <button type="button" className={PLAN_PILL} onClick={() => void share()} disabled={keys.length === 0 || state === "all"}>
            <ShareGlyph />
            Share list
          </button>
        }
      />
      <div>
        <p className={MUTED}>Next 7 days · {rangeLabel({ from: today, to: addDays(today, 6) })}</p>
        <div role="status">{copied && <p className={`${MUTED} mt-1`}>Copied the list. Paste it anywhere.</p>}</div>
      </div>

      {!babyLoading && !activeBaby ? (
        <EmptyState
          icon="👋"
          title="Add a baby first"
          description="Once a baby profile exists you can start logging foods."
          action={<ButtonLink to="/settings">Add a baby</ButtonLink>}
        />
      ) : babyLoading || grocery.isPending ? (
        <SkeletonList count={3} />
      ) : !grocery.data ? (
        <p className="text-sm text-[var(--color-danger)]">Couldn't load the grocery list.</p>
      ) : cards.length === 0 ? (
        <EmptyState
          icon="🛒"
          title="Nothing to buy for the next 7 days"
          description="Foods and recipes planned for the next 7 days show up here until they're served."
          action={
            <ButtonLink to="/plan" variant="secondary">
              Plan these days
            </ButtonLink>
          }
        />
      ) : (
        <>
          {/* The box sits where the rows' boxes do: the card's 1px border and
              its rows' 14px inset, so the two columns line up. */}
          <label className="flex min-h-11 cursor-pointer items-center gap-3 self-start border border-transparent px-3.5 text-[15px] font-semibold text-[var(--color-text)]">
            <input
              type="checkbox"
              checked={state === "all"}
              ref={(box) => {
                if (box) box.indeterminate = state === "some";
              }}
              onChange={() => write(selectAll(stored, shown, keys, Date.now()))}
              className={CHECKBOX}
            />
            Select all
          </label>
          {cards.map((card) => {
            const headingId = `grocery-${card.key}`;
            return (
              <Card key={card.key} as="section" padding="none" aria-labelledby={headingId} className="pt-3 pb-1">
                <div className="flex items-start justify-between gap-2 px-3.5 pb-1">
                  <h2 id={headingId} className="font-h2 break-words text-[var(--color-text)]">
                    {card.title}
                  </h2>
                  {card.times > 1 ? <Badge tone="count">{plannedLabel(card.times)}</Badge> : null}
                </div>
                <ul className="flex flex-col">
                  {card.rows.map((row) => (
                    <GroceryRowItem key={row.key} row={row} checked={row.key in shown} onToggle={() => write(toggleTick(stored, shown, row.key, Date.now()))} />
                  ))}
                </ul>
              </Card>
            );
          })}
        </>
      )}
    </div>
  );
}
