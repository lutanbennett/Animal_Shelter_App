# Feature test plan — meter-readings-schema

## Header

| | |
|---|---|
| Feature | Schema half of meter readings: a `meter_readings` table (opening, closing, units, period) hanging off the bill account |
| Backlog item | `docs/backlog.md` → #mtred (tasks 1 and 2 ticked; 3-5 left open) |
| Branch / worktree | `claude/meter-readings-schema` @ `C:\Development\Animal_Shelter_meter-readings-schema` |
| Dev server | not started — no UI surface in this PR |
| PR | pending: number known once opened |
| Tested by / date | Claude / 2026-12-10 |
| Carries a migration? | yes — `0516_meter_readings.sql` |
| Tested at SHA | `b7eab8448` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — a table to hold meter readings, tied to the account and optionally the bill
- [x] Files/areas touched listed — `supabase/migrations/0516_meter_readings.sql`, `supabase/harness/meter_readings.sql`, `docs/decisions/2026-12-10-meter-readings-schema.md`, `docs/backlog-tasks.json`, `src/lib/audit/recent-changes.ts` (one-line audit exclusion, forced by CI check-audited-tables, as 0510 did), `docs/hard-coded-security-registry.json` (definer_all declared), this plan
- [x] Roles affected identified — none today: nothing reads the table; access follows the `bills.utilities` / `bills.sites` cards
- [x] Anything explicitly **out of scope** written down — all of `src/` (form, report, import) and the meter numbers, which come from the shelter

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` ends `gates: typecheck=0 lint=0 test=0 build=0`, read from the output file
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main` — `check-migration-numbers.mjs`: ok, 0516 against highest 0515
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying — 516 applied, 1 pending (this file)
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — `0516_meter_readings.sql … ok`
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) — `applying 0516_meter_readings.sql … ok`
- [x] File is re-runnable — `if not exists` / `or replace` / `drop … if exists` throughout
- [x] Existing rows still read correctly after the change — additive: a new table only, no existing column or policy touched
- [x] **Constraints and defaults exercised against real rows** — `supabase/harness/meter_readings.sql` on dev: duplicate period, no value, reversed period, negative reading and bill-of-another-account all refused; a deleted bill leaves its reading. Result: `ALL PASSED (rolled back)`
- [x] Down-migration written, or the reason one is not needed is stated — not needed: additive, `drop table meter_readings` undoes it
- [x] Production apply plan stated — 0516 with the next release, any time before the app half deploys; `-- consumer: none`

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface, no code reads this table yet
- [ ] Data persists — n/a: no UI surface; persistence asserted in the §3 harness
- [ ] Create / edit / delete all exercised — n/a: no UI surface; writes exercised in the §3 harness
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no UI input; database refusals asserted in §3
- [ ] Boundary cases checked — n/a: no UI surface; boundaries are in the §3 harness

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| any card holder | meter_readings | read with bills.utilities or bills.sites, write with bills.utilities | n/a — policies resolve through has_permission(); no app code reads the table yet |
| signed out | nothing | nothing | n/a — no grant to anon |

- [ ] Every role above tested — n/a: no UI; the policies are the same shape as 0510 and ask existing activities
- [ ] A role that should not have access is blocked server-side — n/a: no anon grant, restrictive shelter policies as 0392; no new card

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings go through the translation path — n/a: no strings
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — the build gate compiled everything; no existing object changed
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates ran after the sync

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` — tasks 1 and 2 of #mtred ticked in `docs/backlog-tasks.json`; item stays open for tasks 3-5
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-10-meter-readings-schema.md`
- [x] `README.md` still accurate — it does not list tables
- [ ] **Release notes.** — n/a: nobody would notice, no screen reads the table yet
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decisions were measured, not reasoned** — the dry run, apply and harness are real output

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing here derives a date
- [ ] **Boundary or banding change** — n/a: no threshold or cutoff
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — deferred: release manager, for the deploy output
- [ ] Public pages re-checked after a cache purge — n/a: the public site reads none of this

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** — no; `-- consumer: none`
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists — n/a: additive only
- [x] Apply plan stated — 0516 on production with the next release

### Rollback

- [x] Rollback position stated — older code ignores the table; `drop table meter_readings` reverts it

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | info | Harness first run failed: the API sends no shelter header, so inserts took a null shelter_id | fixed — harness sets the header |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — no UI surface | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-10

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — empty: no UI surface

Manual verification by: n/a: no UI surface, no code reads this table yet

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
