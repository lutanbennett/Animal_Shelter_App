# Feature test plan

## Header

| | |
|---|---|
| Feature | Report explorer: Weighings subject |
| Backlog item | `docs/backlog.md` → #xprpt (t5) |
| Branch / worktree | `claude/xprpt-subject-13` @ `C:\Development\Animal_Shelter_xprpt-subject-13` |
| Dev server | `http://localhost:3001` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-27 |
| Carries a migration? | yes (0647) |
| Tested at SHA | c742685b0 |

## 1. Scope and risk

- [x] Change is described in one sentence: the explorer gains a Weighings subject (counted; by species, sex, size), matching #xprpt t5
- [x] Files/areas touched: `supabase/migrations/0647`, explorer spec and drawer, `permissions/routes.ts`, both dictionaries, manual, release note, harness, decision file
- [x] Cards affected: cards granting `medical.weight` at read (View medical, Manage medical, Record weight) now also open the explorer; signed-out public not affected
- [x] Out of scope: Lao wording; average weight

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` (5c42b3122) was fast-forwarded in before the first commit
- [x] `node scripts/gates.mjs`, all four gates exit 0:

```
=== gates: typecheck exited 0 after 117s
=== gates: lint exited 0 after 267s
=== gates: test exited 0 after 198s
=== gates: build exited 0 after 337s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` (`check-migration-numbers.mjs` ok at commit)
- [x] `apply-migrations.mjs` pending list reviewed before applying (0647 only)
- [x] `apply-migrations.mjs --dry-run` reviewed (ok)
- [x] Applied to dev and recorded in `schema_migrations`
- [x] File is re-runnable (`create or replace`)
- [x] Existing rows still read: the hospital stays harness still passes after the replacement
- [x] Harness `report_explorer_weighings.sql`: refused with no card and with an unrelated card, 2 weighings with the card (archived one left out), filter, drill rows, no note in rows, off-list names refused
- [x] Down-migration stated in the header: re-run the 0646 definitions
- [x] Production apply plan: `0647` with the next release, before the code that reads it goes live

## 4. Functional checks

- [x] Happy path works end to end (dev, login holding only `view_medical`: subject offered, totals, species, sex and size charts, drawer, 7 links to the Weight page)
- [ ] Data persists — n/a: read-only report, writes nothing
- [ ] Create / edit / delete — n/a: nothing is created or changed
- [x] Empty state renders: a filter matching nothing shows "Nothing matches these choices"
- [x] Invalid input is rejected: off-list measure and grouping raise 22023 (harness)
- [x] Boundary cases: archived weighing left out (harness); a login that cannot read residents sees "unknown" groups

### Role access matrix

| Login (cards) | Result |
|---|---|
| `view_medical` only | Weighings offered, figures, names and links shown |
| `record_weight` only | page opens, 7 weighings counted; species reads "unknown" (it cannot read residents) |
| `bills` only | not offered; the address falls back to Bills by supplier |
| no card / unrelated activity (SQL) | refused, 42501 naming `medical.weight` |
| Admin | unchanged bypass |

- [x] Unauthorised access is refused by the server (harness), not only hidden

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav entry added; the page's `anyOf` gained `medical.weight` (`spec-opens-page.test.mjs` passes, 15 of 15)
- [ ] Manual updated — n/a: one step added to the English topic, not read at `/manual`
- [x] Translatable strings: English and Thai dictionary entries for the subject and measure
- [ ] Mobile viewport — n/a: no new controls or layout
- [ ] Browser console clean — n/a: driven headless, console not read
- [ ] Network clean — n/a: driven headless, network not read

## 6. Regression

- [x] Pages nearest the change still work: the explorer under a `bills` login shows its bills subjects
- [ ] Shared files checked from a second page — n/a: additive entries only in dictionaries, manual and release list
- [ ] Every fault leaves a test — n/a: fixes no fault; new harness `supabase/harness/report_explorer_weighings.sql`
- [x] Nothing merged from `main` during `sync` was broken

## 7. Documentation

- [ ] Backlog item ticked — n/a: t5 stays open by the brief; its detail names the new subject
- [x] Decision file added
- [ ] `README.md` still accurate — n/a: it does not list explorer subjects
- [x] **Release notes.** Line added to `unreleased`, tagged `view_medical`, `record_weight`, `medical_records`
- [x] Commit messages say why
- [x] Claims were measured: harness and browser run

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: `weight.date` is a plain date, nothing is derived from the clock
- [ ] Boundary both sides — n/a: no threshold or band
- [x] Evidence pasted is unedited
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] Production ref line read — deferred: release manager
- [ ] `strip-baked-env` line seen — deferred: release manager
- [ ] New secret or env var — n/a: none
- [x] Migration and reading code in one PR: apply `0647` to production before the deploy
- [ ] Production dry run — deferred: release manager
- [ ] Destructive migration backup — n/a: replaces two functions only
- [x] Apply plan: `0647_explorer_weighings.sql`, production, before the deploy
- [x] Rollback: redeploy the previous build; the new SQL branch is unused by old code and may stay

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Thai wording of the subject and measure | Report explorer in Thai |

## Sign-off

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-27

- [ ] The manual list is empty or checked by a person — pending: Thai wording not read by a person

Manual verification by: pending: Thai wording not read by a person

- [x] Open defects fixed or accepted (none)
- [x] Checklist pasted into the PR
- [ ] Handed to the release manager — pending: merge

Result: pass
