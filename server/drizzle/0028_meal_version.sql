-- Ledger 1160d: `meals.version` — a write counter the server owns. Every write
-- that changes a meal bumps it, and Edit meal's Save names the version its
-- copy was made from (`If-Match`), so a PATCH made from an older copy is the
-- 409 `meal_changed` instead of quietly undoing a newer write.
--
-- Generated, not hand-written: wholly additive, one NOT NULL column with a
-- constant default, so every existing meal reads as version 1 and (Postgres
-- 11+) no row is rewritten. An older image ignores the column.
ALTER TABLE "meals" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;
