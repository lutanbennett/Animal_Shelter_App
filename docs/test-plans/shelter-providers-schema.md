# Feature test plan — shelter-providers-schema

## Header

| | |
|---|---|
| Feature | Schema half of #prvpk: `shelters.sign_in_providers` (null = every provider the environment offers; never empty; only google/azure), and the specification for the app half |
| Backlog item | `docs/backlog.md` → `#prvpk` (left open: the app half is next, and is card-carrying) |
| Branch / worktree | `claude/shelter-providers-schema` @ `C:\Development\Animal_Shelter_shelter-providers-schema` |
| Dev server | not started — no UI surface in this PR |
| PR | pending: number known once opened |
| Tested by / date | Claude / 2026-11-30 |
| Carries a migration? | yes — `0455_shelter_sign_in_providers.sql` |
| Tested at SHA | `853d9fcde` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — a per-shelter choice of sign-in buttons stored on `shelters`, shaped so empty means "everything" and the database refuses a choice that names nothing real
- [x] Files/areas touched listed — `supabase/migrations/0455_shelter_sign_in_providers.sql`, `supabase/harness/0455_shelter_sign_in_providers_harness.sql`, `docs/decisions/2026-11-30-shelter-sign-in-providers-schema.md`, this plan. Nothing under `src/`
- [x] Cards affected identified — none: no card changes and nothing reads the column. The app half needs a NEW card (no existing card covers sign-in settings); Admin and the signed-out public see no change
- [x] Anything explicitly **out of scope** written down — the login page, the Settings screen, the card, the write path, `offeredSignInProviders()`, the dictionaries, a product-admin setter: all the app half's, specified in the decision file

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly ("Already up to date")
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — closing lines from this run:

```
=== gates: typecheck exited 0 after 85s
=== gates: lint exited 0 after 305s
=== gates: test exited 0 after 57s
=== gates: build exited 0 after 261s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one — `check-migration-numbers.mjs --base origin/main`: highest `0454`, then `ok — 0455_shelter_sign_in_providers.sql`; the brief says no other stream in the batch carries one
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying — `455 applied, 1 pending`
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — `dry-run 0455_shelter_sign_in_providers.sql … ok`
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — `applying 0455_shelter_sign_in_providers.sql … ok`
- [x] File is re-runnable — `add column if not exists`, `drop constraint if exists` then `add constraint`, `comment on`
- [x] Existing rows still read correctly after the change — the harness asserts all 20 dev shelters read null (untouched)
- [x] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness on dev, against a real shelter row. Output: `HARNESS OK: 20 shelters all null (untouched); {}, {NULL}, {google,NULL}, {gogle}, {microsoft}, {google,github} refused; {google}, {azure}, {google,azure}, null accepted`. Its comment says it proves nothing about anon or any login (no claims set)
- [x] Down-migration written, or the reason one is not needed is stated — not needed: additive; the undo (drop the constraint, drop the column) is in the file header
- [x] Production apply plan stated for the release manager — `0455` on `dbkodyyxxhtygxcxmfcu` with any release; harmless before the app half, nothing reads it

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface, no code reads this column yet
- [ ] Data persists — n/a: no UI surface; accepted values asserted in the §3 harness
- [ ] Create / edit / delete all exercised — n/a: no UI surface; updates exercised in the harness
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no UI input yet; the database refusals are asserted in the harness
- [ ] Boundary cases checked — n/a: no UI surface; the boundary values (empty array, null element, unknown name) are in the harness

### Access matrix

| Login | Can reach | Expected | Result |
|---|---|---|---|
| any login | `shelters.sign_in_providers` | refused, as every `shelters` column (0382) | n/a — unchanged by this PR; no grant or policy added |
| signed out | the column | refused | n/a — as above |

- [ ] Every login above tested — n/a: no grant or policy changed; `shelters` stays service-role only
- [ ] A login that should not have access is blocked server-side — n/a: no screen and no new access path

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface yet
- [ ] Translatable strings go through the translation path — n/a: no strings
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — no reader exists; gates (including build) ran after the migration was applied to dev
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch — sync brought nothing new; gates ran after it

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: deliberately left open, the app half is outstanding. Searched for `offeredSignInProviders`, `sign-in button`, `sign_in_providers`: only #prvpk and #39ov2 (emailed sign-in link), which this does not close
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-11-30-shelter-sign-in-providers-schema.md`
- [x] `README.md` still accurate — it does not list `shelters` columns
- [ ] **Release notes.** — n/a: a column nothing reads yet — the note goes with the Settings screen
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned** — the column's behaviour is the harness output above; "no card covers it" was read from `cards.ts`; the write route was read from `shelter-google-connect.ts`

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: no dates
- [ ] **Boundary or banding change** — n/a: no threshold
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — deferred: release manager, for the deploy output; the harness and gates output above is unedited
- [ ] Public pages re-checked after a cache purge — n/a: no public page reads the column

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** — no; `-- consumer: none`, the intended reader named below it
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists — n/a: additive only
- [x] Apply plan stated — `0455` on production with any release; it must be applied before the app half's deploy

### Rollback

- [x] Rollback position stated — code rollback does not revert `0455` and does not need to: nothing reads the column

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | none | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — no UI surface | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-11-30

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — empty: no UI surface

Manual verification by: n/a: no UI surface, no code reads this column yet

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it and summarises §3
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list, as every schema PR is

Result: pass

Release manager acknowledgement: n/a: not yet released
