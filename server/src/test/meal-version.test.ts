// Ledger 1160d: the meal version the server owns (migration 0028) and the
// PATCH's `If-Match` precondition. Every write that changes what Edit meal
// shows bumps it; a PATCH naming an older version is the 409 `meal_changed`
// and writes nothing; no header is today's PATCH (it still bumps).
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mealIfMatch, plateInputFromItems, type MealItem } from "@blw/shared";
import type { Database } from "../db/index.js";
import * as schema from "../db/schema.js";
import { createTestApp, signUpUser, type TestUser } from "./helpers.js";

const migrationsFolder = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../drizzle");

async function applyMigrations(client: PGlite, firstIdx: number, lastIdx: number): Promise<void> {
  const journal = JSON.parse(await fs.readFile(path.join(migrationsFolder, "meta", "_journal.json"), "utf8")) as {
    entries: { idx: number; tag: string }[];
  };
  for (const entry of journal.entries.filter((e) => e.idx >= firstIdx && e.idx <= lastIdx).sort((a, b) => a.idx - b.idx)) {
    const sql = await fs.readFile(path.join(migrationsFolder, `${entry.tag}.sql`), "utf8");
    for (const statement of sql.split("--> statement-breakpoint")) {
      if (statement.trim().length > 0) await client.exec(statement);
    }
  }
}

describe("migration 0028 — meals.version", () => {
  it("adds the column at 1 for every meal, touching no other value", async () => {
    const client = new PGlite();
    try {
      await applyMigrations(client, 0, 27);
      await client.exec(`
        INSERT INTO "user" ("id", "name", "email") VALUES ('u1', 'Parent', 'parent@example.com');
        INSERT INTO "babies" ("id", "user_id", "name", "birth_date") VALUES ('00000000-0000-4000-8000-0000000000b1', 'u1', 'Wren', '2025-05-01');
        INSERT INTO "meals" ("id", "baby_id", "served_at", "reaction_note", "notes", "created_at") VALUES
          ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000b1', '2026-11-01T08:00:00Z', 'hives', NULL, '2026-11-01T08:01:00Z'),
          ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000b1', '2026-11-02T08:00:00Z', NULL, 'ate it all', '2026-11-02T08:01:00Z');
      `);
      const rows = async () =>
        (await client.query(`SELECT "id", "baby_id", "served_at", "reaction_note", "notes", "recipe_id", "recipe_rating", "created_at" FROM "meals" ORDER BY "id"`)).rows;
      const before = await rows();

      await applyMigrations(client, 28, 28);

      expect(await rows()).toEqual(before);
      expect((await client.query(`SELECT "version" FROM "meals" ORDER BY "id"`)).rows).toEqual([{ version: 1 }, { version: 1 }]);
      const columns = await client.query(
        `SELECT "is_nullable", "column_default", "data_type" FROM "information_schema"."columns"
         WHERE "table_name" = 'meals' AND "column_name" = 'version'`,
      );
      expect(columns.rows).toEqual([{ is_nullable: "NO", column_default: "1", data_type: "integer" }]);
      // An older image's insert names no version: it still lands, at 1.
      await client.exec(
        `INSERT INTO "meals" ("baby_id", "served_at") VALUES ('00000000-0000-4000-8000-0000000000b1', now())`,
      );
      expect((await client.query(`SELECT count(*)::int AS "n" FROM "meals" WHERE "version" = 1`)).rows).toEqual([{ n: 3 }]);
    } finally {
      await client.close();
    }
  });
});

describe("meal version and If-Match (ledger 1160d)", () => {
  let app: FastifyInstance;
  let db: Database;
  let close: () => Promise<void>;
  let parent: TestUser;
  let babyId: string;
  const ids: Record<string, string> = {};

  beforeEach(async () => {
    ({ app, db, close } = await createTestApp());
    await db.insert(schema.storageGuidelines).values({ category: "produce_cooked", fridgeHours: 48, freezerDays: 60, roomTempHours: 2, notes: "x" });
    const food = (slug: string, name: string) => ({
      slug,
      name,
      category: "fruit" as const,
      ironLevel: "low" as const,
      vitaminCLevel: "low" as const,
      chokingRisk: "low" as const,
      minAgeMonths: 6,
      prep6m: "a",
      prep9m: "b",
      prep12m: "c",
      storageCategory: "produce_cooked",
    });
    const rows = await db.insert(schema.foods).values([food("banana", "Banana"), food("pear", "Pear"), food("mango", "Mango")]).returning();
    for (const row of rows) ids[row.slug] = row.id;
    parent = await signUpUser(app);
    babyId = (await call("POST", "/api/babies", { name: "Wren", birthDate: "2025-05-01" })).json().id;
  });
  afterEach(async () => {
    await close();
  });

  const call = (method: "GET" | "POST" | "PATCH" | "DELETE", url: string, payload?: unknown, headers: Record<string, string> = {}) =>
    app.inject({ method, url, headers: { cookie: parent.cookie, ...headers }, ...(payload === undefined ? {} : { payload: payload as object }) });
  const ifMatch = (version: number) => ({ "if-match": mealIfMatch(version) });
  const firstItemId = (meal: MealItem) => (meal.items![0] as { id: string }).id;
  const logMeal = async (foodIds: string[], extra: Record<string, unknown> = {}): Promise<MealItem> => {
    const res = await call("POST", `/api/babies/${babyId}/meals`, { items: foodIds.map((foodId) => ({ kind: "food", foodId })), ...extra });
    expect(res.statusCode, res.body).toBe(201);
    return res.json();
  };
  const getMeal = async (id: string): Promise<MealItem> => (await call("GET", `/api/meals/${id}`)).json();
  const stored = async (id: string) =>
    (await db.select({ version: schema.meals.version, notes: schema.meals.notes, reactionNote: schema.meals.reactionNote }).from(schema.meals).where(eq(schema.meals.id, id)))[0]!;
  /** The whole plate as Edit sends it, plus `fields`. */
  const editBody = (meal: MealItem, fields: Record<string, unknown>) => ({
    items: plateInputFromItems(meal.items!),
    servedAt: meal.servedAt,
    reactionNote: meal.reactionNote,
    notes: meal.notes,
    ...fields,
  });

  it("every meal starts at version 1, and the list, the GET and the PATCH answer all carry it", async () => {
    const meal = await logMeal([ids.banana!]);
    expect(meal.version).toBe(1);
    expect((await getMeal(meal.id)).version).toBe(1);
    const legacy = (await call("POST", `/api/babies/${babyId}/meals`, { foodIds: [ids.pear] })).json();
    expect(legacy.version).toBe(1);
    const list = (await call("GET", `/api/babies/${babyId}/meals`)).json().items as MealItem[];
    expect(list.map((row) => row.version)).toEqual([1, 1]);
    // The stale rule on the client compares JSON: one meal reads alike everywhere.
    expect(JSON.stringify(list.find((row) => row.id === meal.id))).toBe(JSON.stringify(await getMeal(meal.id)));
    const patched = await call("PATCH", `/api/meals/${meal.id}`, editBody(meal, { notes: "x" }), ifMatch(1));
    expect(patched.json().version).toBe(2);
    expect(JSON.stringify(patched.json())).toBe(JSON.stringify(await getMeal(meal.id)));
  });

  it("If-Match on the current version: 200, the edit lands and the version goes up by one", async () => {
    const meal = await logMeal([ids.banana!]);
    const res = await call("PATCH", `/api/meals/${meal.id}`, editBody(meal, { reactionNote: "first visit" }), ifMatch(1));
    expect(res.statusCode, res.body).toBe(200);
    expect(await stored(meal.id)).toEqual({ version: 2, notes: null, reactionNote: "first visit" });
  });

  it("If-Match on an older version: 409 meal_changed, and nothing is written", async () => {
    const meal = await logMeal([ids.banana!]);
    // Another device adds Mango and a note (no header, as an older app).
    const other = await call("PATCH", `/api/meals/${meal.id}`, {
      items: [...plateInputFromItems(meal.items!), { kind: "food", foodId: ids.mango }],
      notes: "Fresh copy",
    });
    expect(other.statusCode, other.body).toBe(200);
    const after = await getMeal(meal.id);
    expect(after.version).toBe(2);

    // This device saves from the copy it opened before that.
    const res = await call("PATCH", `/api/meals/${meal.id}`, editBody(meal, { reactionNote: null, notes: "second visit" }), ifMatch(1));
    expect(res.statusCode).toBe(409);
    // The meal as it is now rides on the refusal, byte for byte the GET's, so Edit reloads with no GET.
    expect(res.json()).toEqual({ error: "meal_changed", message: "This meal was changed somewhere else. Reload it and try again.", meal: after });
    expect(JSON.stringify(res.json().meal)).toBe(JSON.stringify(after));
    expect(await getMeal(meal.id)).toEqual(after);
    // A star tap's itemRatings with an old version is refused the same way.
    const star = await call("PATCH", `/api/meals/${meal.id}`, { itemRatings: { [firstItemId(after)]: 5 } }, ifMatch(1));
    expect(star.statusCode).toBe(409);
    expect(star.json().meal).toEqual(after);
    expect(await getMeal(meal.id)).toEqual(after);
    // So does the item-id refusal (a kept item another write replaced).
    const gone = await call("PATCH", `/api/meals/${meal.id}`, { itemRatings: { "00000000-0000-4000-8000-000000000999": 2 } });
    expect(gone.statusCode).toBe(409);
    expect(gone.json()).toMatchObject({ error: "meal_changed", meal: after });
  });

  it("no header behaves as before (the edit lands) and still bumps; `*` is no check", async () => {
    const meal = await logMeal([ids.banana!]);
    const plain = await call("PATCH", `/api/meals/${meal.id}`, { reactionNote: "hives" });
    expect(plain.statusCode, plain.body).toBe(200);
    expect(await stored(meal.id)).toMatchObject({ version: 2, reactionNote: "hives" });
    const any = await call("PATCH", `/api/meals/${meal.id}`, { notes: "any" }, { "if-match": "*" });
    expect(any.statusCode, any.body).toBe(200);
    expect(await stored(meal.id)).toMatchObject({ version: 3, notes: "any" });
  });

  it("a malformed If-Match is a 400 and nothing is written", async () => {
    const meal = await logMeal([ids.banana!]);
    for (const value of ["1", 'W/"1"', '"one"', '"1", "2"']) {
      const res = await call("PATCH", `/api/meals/${meal.id}`, { notes: "nope" }, { "if-match": value });
      expect(res.statusCode, value).toBe(400);
      expect(res.json().error).toBe("invalid_request");
    }
    expect(await stored(meal.id)).toEqual({ version: 1, notes: null, reactionNote: null });
  });

  it("an edit refused for another reason rolls its bump back", async () => {
    const meal = await logMeal([ids.banana!]);
    const bad = await call("PATCH", `/api/meals/${meal.id}`, { items: [] }, ifMatch(1));
    expect(bad.statusCode).toBe(400);
    const stray = await call("PATCH", `/api/meals/${meal.id}`, { itemRatings: { "00000000-0000-4000-8000-000000000999": 3 } }, ifMatch(1));
    expect(stray.statusCode).toBe(409);
    expect((await stored(meal.id)).version).toBe(1);
    expect((await call("PATCH", `/api/meals/${meal.id}`, { notes: "ok" }, ifMatch(1))).statusCode).toBe(200);
  });

  it("another account's meal is still a 404 with no meal in it, whatever version the header names", async () => {
    const meal = await logMeal([ids.banana!], { reactionNote: "private note" });
    const other = await signUpUser(app, "Other Parent");
    // A wrong version too: the 409 meal_changed carries the meal, so who owns it is settled first.
    for (const version of [1, 2, 7]) {
      const res = await app.inject({ method: "PATCH", url: `/api/meals/${meal.id}`, headers: { cookie: other.cookie, ...ifMatch(version) }, payload: { notes: "x" } });
      expect(res.statusCode, `If-Match ${version}`).toBe(404);
      expect(res.body, `If-Match ${version}`).not.toContain("private note");
    }
    expect((await stored(meal.id)).version).toBe(1);
  });

  it("every PATCH shape and field bumps the version", async () => {
    const recipe = (await call("POST", "/api/recipes", { title: "Mash", minAgeMonths: 6, ingredients: [{ foodId: ids.pear, quantityNote: "1" }] })).json().id;
    const meal = await logMeal([ids.banana!]);
    const edits: [string, unknown][] = [
      ["plate items", { items: [...plateInputFromItems(meal.items!), { kind: "food", foodId: ids.mango }] }],
      ["plate star (itemRatings)", { itemRatings: { [firstItemId(meal)]: 4 } }],
      ["servedAt", { servedAt: "2026-11-20T08:00:00.000Z" }],
      ["reactionNote", { reactionNote: "rash" }],
      ["notes", { notes: "ate it all" }],
      ["legacy foodIds", { foodIds: [ids.banana, ids.pear] }],
      ["legacy foodRatings", { foodRatings: { [ids.banana!]: 3 } }],
      ["legacy recipeIds", { recipeIds: [recipe] }],
      ["legacy recipeRatings", { recipeRatings: { [recipe]: 5 } }],
      ["legacy recipeId", { recipeId: null }],
    ];
    let version = 1;
    for (const [label, body] of edits) {
      const res = await call("PATCH", `/api/meals/${meal.id}`, body);
      expect(res.statusCode, `${label}: ${res.body}`).toBe(200);
      version += 1;
      expect(res.json().version, label).toBe(version);
      expect((await stored(meal.id)).version, label).toBe(version);
    }
  });

  it("a custom food Replace bumps every meal that ate it, and no other", async () => {
    const custom = await call("POST", "/api/foods", { name: "Banana bread", category: "grain" });
    expect(custom.statusCode, custom.body).toBe(201);
    const customId = custom.json().id as string;
    const ate = await logMeal([customId]);
    const other = await logMeal([ids.pear!]);
    // A meal that only counted the food inside a recipe: no item names it directly.
    const recipe = await call("POST", "/api/recipes", {
      title: "Bread mash",
      minAgeMonths: 6,
      ingredients: [{ foodId: customId, quantityNote: "1" }, { foodId: ids.pear, quantityNote: "1" }],
    });
    expect(recipe.statusCode, recipe.body).toBe(201);
    const counted = (await call("POST", `/api/babies/${babyId}/meals`, { items: [{ kind: "recipe", recipeId: recipe.json().id }] })).json() as MealItem;
    expect(counted.items!.some((item) => (item as { foodId?: string }).foodId === customId)).toBe(false);
    const res = await call("POST", `/api/foods/${customId}/replace`, { replacementId: ids.banana });
    expect(res.statusCode, res.body).toBe(200);
    expect((await stored(ate.id)).version).toBe(2);
    expect((await stored(counted.id)).version).toBe(2);
    expect((await stored(other.id)).version).toBe(1);
    // An Edit copy from before the Replace names the old version: refused.
    for (const meal of [ate, counted]) {
      const stale = await call("PATCH", `/api/meals/${meal.id}`, { notes: "x" }, ifMatch(1));
      expect(stale.statusCode).toBe(409);
      expect(stale.json().error).toBe("meal_changed");
    }
  });

  it("two PATCHes made from one copy at once: exactly one lands", async () => {
    const meal = await logMeal([ids.banana!]);
    const [a, b] = await Promise.all([
      call("PATCH", `/api/meals/${meal.id}`, editBody(meal, { reactionNote: "first visit" }), ifMatch(1)),
      call("PATCH", `/api/meals/${meal.id}`, editBody(meal, { notes: "second visit" }), ifMatch(1)),
    ]);
    expect([a.statusCode, b.statusCode].sort()).toEqual([200, 409]);
    const winner = a.statusCode === 200 ? { reactionNote: "first visit", notes: null } : { reactionNote: null, notes: "second visit" };
    expect(await stored(meal.id)).toEqual({ version: 2, ...winner });
  });

  it("an edit landing just before a PATCH's transaction still refuses that PATCH", async () => {
    // PGlite runs one query at a time, so the test above can never put a write between a PATCH's read and its own
    // write. This lands the first edit right as the second PATCH opens its transaction: a version read any earlier
    // and compared in JS would let the second through and silently undo the first on real Postgres.
    const meal = await logMeal([ids.banana!]);
    const realTransaction = db.transaction;
    let competing: (() => Promise<void>) | null = async () => {
      const first = await call("PATCH", `/api/meals/${meal.id}`, editBody(meal, { reactionNote: "first visit" }), ifMatch(1));
      expect(first.statusCode, first.body).toBe(200);
    };
    (db as { transaction: unknown }).transaction = async (...args: unknown[]) => {
      // Only the meals route's own transaction, never one opened on the way in (auth).
      const run = /routes[\\/]meals\.ts/.test(new Error().stack ?? "") ? competing : null;
      competing = run ? null : competing;
      if (run) await run();
      return Reflect.apply(realTransaction, db, args);
    };
    const second = await call("PATCH", `/api/meals/${meal.id}`, editBody(meal, { notes: "second visit" }), ifMatch(1));
    expect(competing, "the first edit ran inside the second PATCH").toBeNull();
    expect(second.statusCode, second.body).toBe(409);
    expect(await stored(meal.id)).toEqual({ version: 2, reactionNote: "first visit", notes: null });
  });
});
