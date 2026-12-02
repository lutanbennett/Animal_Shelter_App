# Feature test plan

---

## Header

| | |
|---|---|
| Feature | `remove-shelter.mjs --clear`: a test shelter's own rows are cleared with it in one transaction, refusing by name while audit rows remain |
| Backlog item | `docs/backlog.md` → `#tstrm` (not ticked: the production run and Lutan's audit ruling are left) |
| Branch / worktree | `claude/test-shelters-removable` @ `C:\Development\Animal_Shelter_test-shelters-removable` |
| Dev server | n/a: an operator script, no page |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-02 |
| Carries a migration? | no |
| Tested at SHA | 8025669e9 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — `scripts/remove-shelter.mjs`, `docs/decisions/2026-12-02-test-shelters-removable.md`, `docs/backlog.md` (the item's title and tag)
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — none: an operator script run with the Management API token, no card or page involved
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — the `audit_log` ruling (Lutan's), any production run, the second shelter's key, `#sndpt`'s trial shelters

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, each `<N>` that gate's own exit code, and every `<N>` is `0`.** Pasted below as the run printed it

```
=== gates: typecheck exited 0 after 124s
=== gates: lint exited 0 after 364s
=== gates: test exited 0 after 63s
=== gates: build exited 0 after 269s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR (runs the same four gates, among its other checks) — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration
- [x] Existing rows still read correctly after the change (checked against real dev data) — every other shelter's count in all 115 `shelter_id` tables, plus the `audit_log` total, identical before and after (decision file, "Proof on dev")
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no migration; the tool's own dry run is a rolled-back transaction and was exercised on dev
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration; the production run's steps are in the decision file

## 4. Functional checks

- [x] Happy path works end to end — `tstrm-clear-fixture --clear --apply` on dev: cleared 52 rows in 6 tables and deleted the shelter, 0 audit rows written for it
- [x] Data persists — reload the page and the change is still there — re-run reports "No shelter with key"
- [x] Create / edit / delete all exercised (whichever the feature has) — delete only; the refusal and the dry run were exercised too
- [x] Empty state renders sensibly (no rows yet) — an inert shelter takes the unchanged existing path
- [x] Invalid input is rejected with a readable message, not a crash — a shelter with audit rows is refused by name, exit 1, nothing changed
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — an audited table with rows is refused alongside audit_log; bill_kinds' parent/child foreign key ordered by retry

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | operator script | no login involved | n/a |

- [ ] Every login above tested — n/a: no page or login; the script runs with the Management API token
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: no URL

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — n/a: no page
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: an operator script no shelter user meets
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: no user-facing strings
- [ ] Mobile viewport (375px) — n/a: no page
- [ ] Browser console clean — n/a: no page
- [ ] Network clean — n/a: no page

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — the existing refusal (no `--clear`) still lists rows and exits 1, on both fixtures
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — n/a: no shared file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: not done until the shelters are gone from production; title rewritten and tag set to a decision by Lutan instead
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: an operator script no shelter user, Admin or product administrator meets on any screen
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** — every count in the decision file is from the dev run

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: a script, nothing is deployed
- [ ] Deployed SHA matches the tested SHA — n/a: nothing is deployed

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: a script, nothing is deployed
- [ ] Smoke-tested on `test.lannacare.org` — n/a: no page
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: no date logic
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary** — n/a: no boundary
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages re-checked after a cache purge — n/a: no public page

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — n/a: nothing is deployed
- [ ] `strip-baked-env` seen in the deploy output — n/a: nothing is deployed
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated, **including what it does not cover** — deferred: whoever runs the production removal after Lutan's ruling; a removed shelter is not restorable except from backup, which is why it waits on him

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| — | nothing: no surface a person looks at | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-02

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: no surface for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is linked from the PR body
- [ ] Handed to the production release manager — n/a: nothing ships to production from this PR

Result: pass

Release manager acknowledgement: n/a: nothing ships to production from this PR
