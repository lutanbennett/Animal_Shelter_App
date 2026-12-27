# Feature test plan

## Header

| | |
|---|---|
| Feature | Report explorer: Hospital stays subject |
| Backlog item | `docs/backlog.md` → #xprpt (t5) |
| Branch / worktree | `claude/xprpt-subject-12` @ `C:\Development\Animal_Shelter_xprpt-subject-12` |
| Dev server | `http://localhost:3007` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-27 |
| Carries a migration? | yes (0646) |
| Tested at SHA | d0bab06a5 |

## 1. Scope and risk

- [x] Change is described in one sentence: the explorer gains a Hospital stays subject (stays, days in hospital; by species, sex, status), matching #xprpt t5
- [x] Files/areas touched: `supabase/migrations/0646`, `src/lib/explorer/spec.ts`, explorer drawer, both dictionaries, release note, harness, decision file
- [x] Cards affected: any card granting `resident.record` at read; signed-out public not affected (no anon grant added)
- [x] Out of scope: the manual, and Lao wording

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — already up to date with `origin/main`
- [x] `node scripts/gates.mjs`, all four gates exit 0:

```
=== gates: typecheck exited 0 after 213s
=== gates: lint exited 0 after 255s
=== gates: test exited 0 after 124s
=== gates: build exited 0 after 350s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` (`check-migration-numbers.mjs --base origin/main` ok)
- [x] `apply-migrations.mjs --status` reviewed before applying
- [x] `apply-migrations.mjs --dry-run` reviewed (ok)
- [x] Applied to dev and recorded in `schema_migrations`
- [x] File is re-runnable (`create or replace`)
- [x] Existing rows still read: the procedures harness still passes after the replacement
- [x] Harness `report_explorer_hospital_stays.sql`: refused with no card and with an unrelated card, stays 2 and days 5 with the card, filter, drill rows, no note in rows, off-list names refused
- [x] Down-migration stated in the header: re-run the 0645 definitions
- [x] Production apply plan: `0646` with the next release, before the code that reads it goes live

## 4. Functional checks

- [x] Happy path works end to end (dev, login holding only `view_residents`: subject offered, totals, days drawer, record link)
- [ ] Data persists — n/a: read-only report, writes nothing
- [ ] Create / edit / delete — n/a: nothing is created or changed
- [ ] Empty state renders sensibly — n/a: the explorer's shared empty state is unchanged
- [x] Invalid input is rejected: off-list measure and grouping raise 22023 (harness)
- [x] Boundary cases: an open stay counts to today, a stay counts at least 1 day (query), two stays for one animal (harness)

### Role access matrix

| Login (cards) | Result |
|---|---|
| `view_residents` only | Hospital stays offered, figures shown |
| `bills` only | not offered; the address falls back to Bills by supplier |
| no card / unrelated activity (SQL) | refused, 42501 naming `resident.record` |
| Admin | unchanged bypass |

- [x] Unauthorised access is refused by the server (harness), not only hidden

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav entry added or changed
- [ ] Manual updated — n/a: the brief excludes `src/lib/manual/`; reported in the PR
- [x] Translatable strings: English and Thai dictionary entries added for the subject and both measures
- [ ] Mobile viewport — n/a: no new controls or layout; same selects and chart
- [ ] Browser console clean — n/a: driven headless, console not read
- [ ] Network clean — n/a: driven headless, network not read

## 6. Regression

- [x] Pages nearest the change still work: the explorer under a `bills` login shows its bills subjects
- [ ] Shared files checked from a second page — n/a: additive entries only in the dictionaries and release list
- [ ] Every fault leaves a test — n/a: fixes no fault; new harness `supabase/harness/report_explorer_hospital_stays.sql`
- [x] Nothing merged from `main` during `sync` was broken (already up to date)

## 7. Documentation

- [ ] Backlog item ticked — n/a: t5 stays open by the brief; its detail names the new subject
- [x] Decision file added
- [ ] `README.md` still accurate — n/a: it does not list explorer subjects
- [x] **Release notes.** Line added to `unreleased`, tagged `view_residents`
- [x] Commit messages say why
- [x] Claims were measured: harness and browser run

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: dates are taken in Asia/Bangkok in SQL, as the other subjects are
- [ ] Boundary both sides — n/a: no threshold or band
- [x] Evidence pasted is unedited
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] Production ref line read — deferred: release manager
- [ ] `strip-baked-env` line seen — deferred: release manager
- [ ] New secret or env var — n/a: none
- [x] Migration and reading code in one PR: apply `0646` to production before the deploy
- [ ] Production dry run — deferred: release manager
- [ ] Destructive migration backup — n/a: replaces two functions only
- [x] Apply plan: `0646_explorer_hospital_stays.sql`, production, before the deploy
- [x] Rollback: redeploy the previous build; the new SQL branch is unused by old code and may stay

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Thai wording of the subject and measures | Report explorer in Thai |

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
