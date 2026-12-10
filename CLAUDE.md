# Little Meals (repo: blw-app)

Baby-led weaning PWA. Live at https://littlemeals.org. Owner: GitHub `brendatrieu` (use they/them).
Full context, history, and open items: **read `docs/HANDOFF.md` before substantive work.**

## The one rule that can hurt production

**Pushing to `main` deploys to production.** Commit locally as you go; push ONLY when the owner says "push".
After a deploy, remind the owner to fully quit and relaunch the installed app. Since the update card (ledger 790), later deploys show "A new version is ready." with Reload on Home instead (once per version, then a "Update available" row on More); the deploy that first ships 790 still needs a full quit and reopen, twice.

## Commands

Node 24 via nvm — every shell needs: `export PATH=~/.nvm/versions/node/v24.19.0/bin:$PATH`

| What | Where | Command |
|---|---|---|
| Dev (API :3000 + Vite :5173) | root | `ADMIN_EMAILS=dev-bypass@localhost.local pnpm dev` |
| Typecheck (rebuilds `shared` first) | root | `pnpm typecheck` |
| Lint (must be 0 errors, 0 warnings) | root | `pnpm lint` |
| Client tests (~40 s) | `client/` | `pnpm vitest run` |
| Server tests (7–9 min, background it) | `server/` | `pnpm vitest run --testTimeout=60000 --hookTimeout=60000` |
| Migrate + seed dev DB | `server/` | `pnpm db:seed` (stop the API first) |

- Run root `pnpm typecheck` BEFORE server tests after any `shared/` edit (server reads `shared/dist`). `tsc` inside `client/` alone proves nothing.
- Chain gates with `&&` so a red gate blocks what follows.
- Local dev needs no login (loopback auth bypass as `dev-bypass@localhost.local`) and no database (PGlite).
- After a new migration or seed change: kill the API (`lsof -tiTCP:3000`), `pnpm db:seed` in `server/`, `touch server/src/index.ts`.

## Conventions that are easy to get wrong

- **Tests run in a node environment — there is no DOM.** Markup is pinned with `renderToString`; behaviour (effects, handlers, state) is pinned by calling the component as a plain function with React's hooks mocked through a `vi.hoisted` store. Copy the idiom from `client/src/components/ui/Menu.handlers.test.ts` or `Sheet.handlers.test.ts`. Do not add jsdom.
- **Anything that floats over the page must portal to `document.body`** (`Sheet`, `Dialog`, `Menu` all do). An absolutely-positioned popover cannot out-paint a later sibling, whatever its z-index.
- **Never trust `window.innerHeight` / `visualViewport` alone on iOS.** Compare against a rendered element's own `getBoundingClientRect()` (see `Menu.tsx`). Never use `position: fixed` for page chrome: the bottom nav is `sticky` in flow on purpose.
- Styling is CSS custom properties in `client/src/styles/index.css` (theme "Seaside"), used as `text-[var(--color-x)]`. A new token must be declared in `:root`, the `prefers-color-scheme: dark` block, AND `:root[data-theme="dark"]` — a test enforces the two dark blocks match. `contrast.test.ts` is a WCAG gate on declared pairings.
- `shared/` holds the zod schemas both sides use. Changing an export shape means bumping `ACCOUNT_EXPORT_VERSION` (now 22).
- Migrations are in `server/drizzle/` (latest 0028). **The app has real users: migrations must preserve data.** Any destructive schema change needs the owner's explicit go.
- Rollback limit (several recipes per meal, 0020/0021): once the app that SENDS `recipeIds` ships (phase 3), never roll production back past the phase 2 server image. An older server would drop `recipeIds`, could delete a recipe that is a meal's second or later recipe, and 400 every analytics batch carrying `recipe_kind: "several"`. A migration that fails at container start takes the site down (it does not keep the old release): see `docs/deploy-oracle.md` "Failed start and rollback".
- Rollback limit (plate items, 0024, ledger 901): rolling back to the 0023 image is safe until the client that SENDS `items` ships (the boot heal rebuilds items an older image left behind). After that, never roll back past the first 0024 image: an older server 400s every meal create (it needs `foodIds`), silently drops an `items` edit sent with other fields, and 400s analytics carrying the new values. Planning (Phases 3-4) adds one more: once its client ships, never roll back past the planning server image (the plan endpoints would 404). An older image on the 0025 database (additive) keeps working, except that its custom-food Replace drops the replaced food from plans instead of moving it. An older image on the 0026 database (additive, `recipes.deleted_at`, ledger 957) ignores the column, so it lists soft-deleted recipes again (Recipes, search, pickers) and lets them be logged, stored and edited; history stays intact and the next current image hides them again. Acceptable for a short rollback; its recipe delete still 409s while a meal or container names the recipe. An older image on the 0027 database (additive, `user_preferences.plan_offer_dismissed_at`, ledger 995) ignores the column and shows 948's "Nothing planned for today." to everyone again (no offer, no Not now); safe, and the next current image honours the stored Not now. That older server also 400s every analytics batch carrying `plan_offer_*` events or an anonymous `/welcome` screen view (ledger 995, 992): analytics loss only, nothing else breaks. All of this (0024–0026, plate and planning clients with their servers) ships in one push, so the after-ship limits hold from that deploy on. The 0020/0021 limit still stands. The 0024 push waits for the prod-backup dry run (`server/scripts/plate-dry-run.ts`, `docs/deploy-oracle.md` "Plate migration dry run"): 0 mismatches, drift 0.
- Rollback limit (cook mode, ledger 1097): an older server 400s every analytics batch carrying any event whose `route` or `from_route` is `/recipes/:id/cook` (screen views, `session_started`/`pwa_launch` fired there, and the next screen view's `from_route`; the route is a closed enum in `shared/src/usage.ts`): analytics loss only, cook mode and everything else keep working. No migration.
- Rollback limit (grocery list, ledger 1171): an older server 404s `GET /api/babies/:babyId/grocery`, so the Grocery list page shows its error state (a phone that already has the list cached keeps showing that copy: it sits under the "plan" query key, restored offline), and 400s every analytics batch carrying an event whose `route` or `from_route` is `/plan/grocery`: analytics loss only, the Meal Plan and everything else keep working. No migration (ticks live on the phone).
- Rollback limit (meal version, 0028, ledger 1160d): an older image on the 0028 database (additive, `meals.version`) ignores the column and the `If-Match` header, so there is no conflict check during a rollback: an Edit Save from an older copy can undo a newer write again, as before 1160d. Its answers carry no `version`, so for a meal it answered a newer client still running shows no saved copy on a stalled Edit (loading, as before 1159b) and sends no `If-Match` (a copy cached before the rollback can still show and send one, which the old image ignores); its 409 `meal_changed` carries no meal, so Edit refetches. Writes it makes do not bump the version, so a copy made before them still passes the check after rolling forward. Its inserts get version 1 from the default; nothing else breaks.
- Seeds (`server/db/seeds/`) sit outside `tsc`; the test suite exercises them. Guards: every food ≥3 recipes, spices & herbs none (ledger 998), ingredient/info foods (`foods.kind`, ledger 838) none; cooked recipes state times and temperatures.
- Analytics is first-party and stores no messages or stacks, ever (`docs/analytics.md`). Do not weaken that for debuggability.
- Commit messages: write to a file and `git commit -F` (shell quoting has eaten trailers before).
- **Native-ready (owner's standing rule):** the end goal is an App Store app, so build as if a native shell will wrap or replace this UI. Keep logic and validation in `shared/` or plain TS modules, not in components or browser-only APIs. Everything goes through the REST API. Keep web-only pieces (service worker, install/update prompts, browser storage) behind small swappable modules, like `client/src/pwa/updateMode.ts`, and never rely on the service worker for correctness. Respect safe areas. Keep in-app account deletion.

## Working with the owner

- Be concise: lead with the answer, one reason per point.
- "Maybe", "I wonder", "not sure", "what do you think" = they want your opinion and a short discussion FIRST. Do not start building.
- When a batch is done, give a short checklist of what they should review on their phone.
- Verify UI headlessly (driver script in `docs/HANDOFF.md`); do not open the Browser preview pane unless asked.
- Reproduce a bug before fixing it, and prove the fix with a measurement (hit-test, computed style), not reasoning. Reasoning about z-index and viewport sizes has been wrong here more than once.
- Remove any data you seed into the dev database for a check.
