# Feature test plan — bill-reason-schema

## Header

| | |
|---|---|
| Feature | Schema half of the bill no-invoice reason: `bills.no_invoice_reason` (history, lost, damaged, never issued), declare/undo functions, `save_bill()` key, view exclusion |
| Backlog item | `#blimp` t56, `#slgap` t5 (database halves), `#slgap` t6 and `#nodoc` t46 (ticked) |
| Branch / worktree | `claude/bill-reason-schema` @ `C:\Development\Animal_Shelter_bill-reason-schema` |
| Dev server | not started — no UI surface in this PR |
| PR | pending: number known once opened |
| Tested by / date | Claude / 2026-12-19 |
| Carries a migration? | yes — `0580_bill_no_invoice_reason.sql` |
| Tested at SHA | `6982c05d5` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — one stored reason on a bill, history needing no slip and the other three needing a payment slip, leaving the awaiting list
- [x] Files/areas touched listed — migration 0580, its harness, a decision file, `docs/backlog-tasks.json`, this plan
- [x] Roles affected identified — none see a change: no app code sends or reads the reason yet; the declare functions ask `bills.correct`
- [x] Anything explicitly **out of scope** written down — the app half (`bill-reason-app`), the 0574 slip trigger, `slip-makes-bill`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — see PR body
- [x] `node scripts/gates.mjs` ends with all four exit codes read from its output file, pasted in the PR body
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one — `check-migration-numbers.mjs` ok, 0580 against 0579
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying — 580 applied, 1 pending
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — `ok`
- [x] Applied to **dev** and recorded in `schema_migrations` — `applying 0580_bill_no_invoice_reason.sql … ok`
- [x] File is re-runnable — add column if not exists, drop/create trigger and view, create or replace functions
- [x] Existing rows still read correctly after the change — the view is 0577's text with one added exclusion; the new column is null for every existing bill
- [x] **Constraints and defaults exercised against real rows** — `supabase/harness/0580_bill_no_invoice_reason_harness.sql` ended `HARNESS OK noinv` (history accepted without slip; other three refused without and accepted with one; edit leaves reason alone; card refused; other shelter refused; list leaves and returns on undo)
- [x] Down-migration written, or the reason one is not needed is stated — not needed: additive; old code ignores the columns
- [x] Production apply plan stated for the release manager — with the next release; `-- consumer: none yet`, the app half reads it

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface; exercised in the harness
- [ ] Data persists — n/a: no UI surface; asserted in the harness
- [ ] Create / edit / delete all exercised — n/a: no UI surface; create, edit and undo exercised in the harness
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no UI; unknown reason and missing slip raise named errors, asserted in the harness
- [ ] Boundary cases checked — n/a: no UI surface; edit-with-key-sent-as-lost asserted in the harness

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| any login holding `bills.correct` | declare / undo | allowed | n/a — asserted by card in the harness, not by role |
| a login without `bills.correct` | declare / undo | refused | n/a — asserted in the harness |
| another shelter | declare / undo | refused | n/a — asserted in the harness |

- [ ] Every role above tested — n/a: access is by card and was asserted in the harness
- [ ] A role that should not have access is blocked server-side — n/a: asserted server-side in the harness (no UI exists)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface yet
- [ ] Translatable strings go through the translation path — n/a: no strings
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — `save_bill()` restated from 0579 with only the new key added; harness exercised create and edit
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` — tasks ticked in `docs/backlog-tasks.json` (`#slgap` t6, `#nodoc` t46); t5 and t56 stay open for their app halves, with notes
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-19-bill-no-invoice-reason.md`
- [x] `README.md` still accurate — it does not describe bill columns
- [ ] **Release notes.** — n/a: no shelter user would notice; nothing reads the reason yet
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned** — harness and apply output read

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing here derives a date
- [ ] **Boundary or banding change** — n/a: no threshold or cutoff
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — deferred: release manager
- [ ] Public pages re-checked after a cache purge — n/a: the public site reads none of this

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** — no; the app half follows in the next batch
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists — n/a: additive only
- [x] Apply plan stated — with the next release

### Rollback

- [x] Rollback position stated — older code ignores the new columns; the restated `save_bill()` is 0579's plus one optional key

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | none | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — no UI surface | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-19

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — empty: no UI surface

Manual verification by: n/a: no UI surface

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
