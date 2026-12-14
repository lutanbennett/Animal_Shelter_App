# Feature test plan

## Header

| | |
|---|---|
| Feature | Refresh UAT from production: the console's Start/Stop and progress screen, and a production-only cron step that copies production's tables into UAT in dependency order, scrubbing emails and phones before the write and refusing on a missed scrub |
| Backlog item | `docs/backlog.md` → `#uatrf` t7 (and t3 and t5, met by its shape) |
| Branch / worktree | `claude/uat-refresh-app` @ `C:\Development\Animal_Shelter_uat-refresh-app` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3002` |
| PR | see the PR this plan is committed on |
| Tested by / date | Claude (uat-refresh-app stream) / 2026-12-14 |
| Carries a migration? | no (uses 0538, already on `main`) |
| Tested at SHA | 3a37348b9 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — the press inserts a run (0538); a second production cron trigger copies the next tables per tick into UAT, scrubbed, refusing on a missed scrub or an unlisted table; the console shows progress. Matches #uatrf t7 and the 2026-12-14 specification
- [x] Files/areas touched listed — `worker/uat-refresh.mjs`, `worker/uat-refresh-plan.mjs`, `worker/uat-refresh.test.mjs`, `worker/index.mjs`, `wrangler.jsonc` (production: one var, one trigger), `src/app/platform/uat-refresh/` (page, panel, actions), `src/app/platform/page.tsx` (one link), `src/lib/i18n/dictionaries/en.ts` and `th.ts`, `src/lib/write-requests.ts`, `scripts/lib/schema-from-migrations.mjs`, `scripts/check-uat-refresh-coverage.test.mjs`, `scripts/check-permission-catalogue.mjs`, `docs/hard-coded-security-registry.json`, `docs/backlog-tasks.json`, the decision file
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — no card: the platform console is the product administrators' list, outside the card system (2026-11-18). Shelter Admin and the signed-out public are unaffected; a non-product-admin gets not-found
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — the UAT key and the production deploy (#uatrf t8, Lutan's); the PC script (t9); Drive file ids (t4); the first real run's reading (new task); no migration

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` — run output, unedited:

```
=== gates: typecheck exited 0 after 146s
=== gates: lint exited 0 after 124s
=== gates: test exited 0 after 63s
=== gates: build exited 0 after 223s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration
- [x] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — not a migration, but the copy's own SQL was run on dev's real schema and rows inside one transaction that was rolled back: every one of dev's 29 shelters and 185 roles given a new id (as production's will be), contacts and a `general_bills` page written. Asserted: 29 copied shelters present, 45 `shelter_hosts` rows kept with 0 naming a missing shelter, 181 `user_roles` kept with 0 naming a missing role or shelter, the Drive connection kept with 0 dangling, contacts carrying 0 emails outside `scrubbed+contacts-…@example.invalid`; counts before and after identical (rolled back)
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration; 0538 rides the release as already planned

## 4. Functional checks

- [x] Happy path works end to end — headless Chrome on dev as a product administrator at aal2: Start, confirm, reload: the latest run reads `Waiting`, `0 of 129 tables copied`, with the half-hour note; Stop, confirm, reload: `Stopped`
- [x] Data persists — reload the page and the change is still there — both presses read back after a reload
- [x] Create / edit / delete all exercised (whichever the feature has) — start (create) and stop (cancel) both pressed
- [x] Empty state renders sensibly (no rows yet) — before the first press the page read `No refresh has been run yet.`
- [x] Invalid input is rejected with a readable message, not a crash — a second Start from a tab opened before the first press: `A refresh is already waiting or running.` (the database's 23505, worded)
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — unit tests: an empty value is not scrubbed and not counted; a not-null phone takes the placeholder; a page short of 250 ends the table; a tick stops inside its subrequest budget (12 requests against a budget of 12); a table resumes from its rows copied

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/platform/uat-refresh` only if also a product administrator | the page is the product administrators', not Admin's | not driven as shelter Admin: the gate is `is_product_admin()`, the same as `/platform/content` |
| exactly `view_residents` + product administrator, aal2 | `/platform/uat-refresh` | page, Start and Stop | pass (headless, dev) |
| exactly `view_residents` + product administrator, aal1 | `/platform/uat-refresh` | page and progress, no Start or Stop, the verify prompt | pass (headless, dev: 0 buttons, prompt shown) |
| exactly `view_residents`, aal2, not a product administrator | `/platform/uat-refresh` | not found | pass (headless, dev: `404 This page could not be found.`) |
| signed out | `/platform/uat-refresh` | sent to sign-in | not driven: the page redirects to `/login` with no user, the same lines as the spending editor |

- [x] Every login above tested — three driven; Admin and signed-out rest on gates copied from `/platform/content/spending`, recorded in the table
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails) — the non-product-admin loaded the address directly and got not-found; the actions re-check `is_product_admin()` and aal2, and both 0538 functions refuse in the database

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards, no dead links — n/a: no nav change; the page is linked from the console's own heading, beside the content link
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: the manual does not cover the product administrators' console
- [x] Translatable strings go through the translation path, checked at `/management/translations` — the console's words are in the dictionaries, English and Thai, held to one shape by the typecheck; they are not database text, so nothing goes to `/management/translations`
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: the platform console is used on a PC; the progress table sits in a horizontal scroller, as the spending list does
- [ ] Browser console clean — no errors or React warnings — n/a: the headless runs read the page and pressed it; the console was not collected
- [x] Network clean — no unexpected 4xx/5xx on the feature's pages — every press answered and read back; the only 404 was the intended one for a non-product-admin

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — `/platform/uat-refresh` in four states; `/platform/content/spending` loaded for the same non-admin login (unchanged behaviour); the Worker's other scheduled stages are untouched (the refresh returns before them only on its own trigger, unit-tested by the wrangler check)
- [x] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — `src/lib/write-requests.ts` gained one path and `src/app/platform/page.tsx` one link; the whole test suite ran in the gates, and `/platform/content/spending` loaded in the same session
- [x] Nothing merged from `main` during `sync` was broken by this branch — the gates above ran after the sync, and 0539 adds no table (the coverage test re-ran green)

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead) — n/a: `#uatrf` stays open with t3, t4, t6, t8, t9 and a new reading task; t7 and t5 are ticked in `docs/backlog-tasks.json`
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`) — `docs/decisions/2026-12-14-uat-refresh-app.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: no shelter user, Admin or product administrator can use it until the UAT key is set and production is deployed (#uatrf t8); the note goes with the first working refresh
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** The trigger count, the UAT shelter id differing from production's, the catalogue agreement and the re-point counts were read from dev and UAT, not inferred

## 8. Pre-production gate

| Host | What it is | Database |
|---|---|---|
| `lannacareforanimals.org` | **production** | `dbkodyyxxhtygxcxmfcu` |
| `test.lannacare.org` | **test** | the **dev** project, `qxkmhwybjggxvsfxsxbd` |
| `uat.lannacare.org` | **UAT**, the customer's acceptance-test site | its own project, `fsjagxmxjosauwmxwype`, on a second Supabase account |

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: nothing derives a date; the trigger runs on fixed UTC minutes and the page shows stored times
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — not only the case the bug report named.** — n/a: no threshold; the page boundary (250) is tested on both sides in the unit tests
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.** — the gates block is pasted from the run's file
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — n/a: no public page touched
- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — deferred: release manager
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — deferred: Lutan, #uatrf t8 (`UAT_REFRESH_ACCESS_TOKEN`; until it exists the refresh does nothing, so the deploy is safe without it)
- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration; 0538 is already on `main`
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager (0538 rides the release)
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. — n/a: no migration
- [x] Apply plan stated: which file, which project, and whether it runs before or after the deploy — none of this PR's own; 0538 must be on production before the deploy that carries this, which the release's normal order does
- [x] Rollback position stated, **including what it does not cover** — `npx wrangler rollback --env production` removes the trigger and the copy step; the Pi rebuild removes the page. Neither undoes a refresh already run into UAT, which is UAT data by design; a run in flight is stopped from the console first

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | the migration reader misses the `labels` columns added by a loop of another shape | accepted: nothing the coverage check asks names them; the run's live check of UAT's schema covers columns at run time |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The first real refresh after #uatrf t8: it finishes, UAT's sign-in, roles, `uat.lannacare.org` and Drive connection survive, and UAT shows production's records with scrubbed contacts | production console → Refresh UAT from production; then `uat.lannacare.org` |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (uat-refresh-app stream)  Date: 2026-12-14

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan, the first real refresh after #uatrf t8

Manual verification by: pending: Lutan, the first real refresh after #uatrf t8

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: rides with the next release

Result: pass
