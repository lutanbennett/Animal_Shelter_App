# Test plan: one date rule for animals that have died (#dclck t3)

## Header

| | |
|---|---|
| Feature | The deceased lock is replaced by one rule: nothing may be dated after the death |
| Backlog item | `docs/backlog.md` → #dclck |
| Branch / worktree | `claude/dclck-dates` @ `C:\Development\Animal_Shelter_dclck-dates` |
| Dev server | port 3005 |
| PR | not yet open at this commit |
| Tested by / date | Claude, 2027-01-01 |
| Carries a migration? | yes (`0686_deceased_date_rule.sql`) |
| Tested at SHA | 9c68d5656 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: migration 0686 and its harness, resident sections and hub, the visit, prescription, procedure, diet, weight, immunization, blood test and microchip forms and actions, three upload routes, the held-file drain, dictionaries, manual, docs
- [x] Cards affected identified: no card changes; each restored button still asks the card it asked for a living animal. Admin sees them all; signed out unaffected
- [x] Out of scope written down: Chico's 17 photos (left to the planner), photo uploads from the medical screen (dated today, still refused), the Drive archive PDF not refreshing when an entry is added

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs` four gates all 0, on 9c68d5656

```
=== gates: typecheck exited 0 after 111s
=== gates: lint exited 0 after 112s
=== gates: test exited 0 after 123s
=== gates: build exited 0 after 118s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` (0686 after 0685, `check-migration-numbers.mjs --base origin/main`)
- [x] `apply-migrations.mjs --status` reviewed (after applying: nothing pending)
- [x] `apply-migrations.mjs --dry-run` reviewed
- [x] Applied to **dev** and recorded in `schema_migrations` (re-applied after an edit: `--forget` then apply, dev only, file not on main)
- [x] File is re-runnable
- [x] Existing rows still read correctly (deceased dev resident's pages load, 200)
- [x] Harness `supabase/harness/0686_deceased_date_rule.sql` PASS: death refused naming the later weight entry; death-day weight saved; day after refused; re-date refused; move after refused; back-dated move refused; rename, chip, visit and notes, delete accepted; later chip and visit refused
- [ ] Down-migration — n/a: functions and triggers only, no data changed; restoring the old lock is re-running the previous definitions
- [x] Production apply plan: 0686 on production, in the release's normal order before the deploy (old code keeps working against it)

## 4. Functional checks

- [x] Happy path: weight dated 2026-11-01 saved on a resident who died 2026-11-12
- [x] Data persists: read back after reload
- [x] Create exercised in the browser; change and delete exercised in the harness
- [ ] Empty state — n/a: no new list
- [x] Invalid input: weight dated 2026-11-20 refused with "is after the date of death", nothing saved
- [x] Boundary cases: the death day itself and the day after, in the harness

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | hub and sections of a deceased resident | add and edit offered | as expected |
| exactly `view_residents` | hub; weight and procedures redirect | no add, edit or move links | as expected |
| exactly `view_medical` | hub, weight, procedures | no add, edit or move links | as expected |
| exactly `record_weight` | none of the three (redirected) | cannot view the record | as expected |
| signed out | nothing | unchanged | no route changed its sign-in check |

- [x] Every login above tested (signed out by reading the unchanged checks)
- [x] A login without access is redirected on the URL itself

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`)
- [x] Translatable strings added in English, Thai and Lao; content compiler (`build-content.mjs`) runs
- [ ] Mobile viewport — n/a: buttons that already exist for living animals are shown; no new layout
- [ ] Browser console clean — n/a: proof driven headless, console not collected
- [ ] Network clean — n/a: proof driven headless, page statuses were 200

## 6. Regression

- [x] Hub, weight, prescriptions, procedures, blood tests and edit pages of a deceased resident load
- [x] Shared files (dictionaries) checked by running the app, which caught a phrase the compiler could not take; fixed
- [x] Every fault leaves a test: `supabase/harness/0686_deceased_date_rule.sql`
- [x] Nothing merged from `main` during sync (already up to date)

## 7. Documentation

- [x] Backlog item ticked on this branch
- [x] Decision file `docs/decisions/2027-01-01-deceased-date-rule.md`
- [x] `README.md` still accurate
- [x] **Release notes.** Line added to `unreleased`
- [x] Commit messages say why
- [x] Claims were measured (harness and driven browser)

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone: days compared with `shelter_date()` — deferred: release manager
- [ ] Boundary assertions cover both sides (death day accepted, day after refused, in the harness) — deferred: release manager
- [ ] Evidence is tool output — deferred: release manager
- [ ] Public pages re-checked — deferred: release manager
- [ ] Production project ref line — deferred: release manager
- [ ] strip-baked-env line — deferred: release manager
- [ ] New env vars — deferred: release manager
- [ ] Apply 0686 before deploy — deferred: release manager
- [ ] Production dry-run — deferred: release manager
- [ ] Backup — deferred: release manager
- [ ] Rollback: code by `deploy-pi.sh --ref`; 0686 stays unless the old functions are re-run — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | A move after death was accepted in the first draft of 0686 | fixed, in the harness |
| 2 | high | A regex in a dictionary phrase stopped the app building | fixed |
| 3 | high | The first gates run failed the dictionary content test on the entries-in-the-way phrase | fixed |
| 4 | low | Adding an entry for a deceased resident does not refresh the Drive archive PDF | for the planner to file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-01

### Manual verification

- [x] The manual list above is empty — n/a: nothing listed

Manual verification by: n/a: nothing left for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: PR not yet open
- [ ] Handed to the production release manager — pending: after merge

Result: pass

Release manager acknowledgement: pending  Date: 2027-01-01
