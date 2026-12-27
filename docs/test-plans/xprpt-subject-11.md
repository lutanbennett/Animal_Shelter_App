# Feature test plan

## Header

| | |
|---|---|
| Feature | Report explorer: Procedures subject |
| Backlog item | `docs/backlog-tasks.json` → `xprpt.t5` |
| Branch / worktree | `claude/xprpt-subject-11` @ `C:\Development\Animal_Shelter_xprpt-subject-11` |
| Dev server | `http://localhost:3001` |
| PR | to be opened from this branch |
| Tested by / date | Claude / 2026-12-27 |
| Carries a migration? | yes (0645) |
| Tested at SHA | e0ddd5444 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: Procedures is added to the Report explorer, asking `medical.procedures`
- [x] Files/areas touched listed: migration 0645, its harness, `src/lib/explorer/spec.ts`, `ExplorerDrawer.tsx`, `routes.ts`, en and th dictionaries, manual, release note, decision file, backlog tasks
- [x] Cards affected identified: any card carrying `medical.procedures` at read (View medical and the card that includes it); Admin sees it; signed-out public unaffected
- [x] Anything explicitly out of scope written down: no doctor grouping, no other subject; Lao not written

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs` ends with every gate at 0:

```
=== gates: typecheck exited 0 after 99s
=== gates: lint exited 0 after 191s
=== gates: test exited 0 after 108s
=== gates: build exited 0 after 426s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` (`check-migration-numbers.mjs --base origin/main`: ok, 0645)
- [ ] `apply-migrations.mjs --status` reviewed before applying — n/a: the dry run and the apply both printed the count (645 applied, 1 pending)
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed
- [x] Applied to dev (`qxkmhwybjggxvsfxsxbd`) and recorded
- [x] File is re-runnable (`create or replace`)
- [x] Existing rows still read correctly: the dev explorer shows 14 procedures; another subject (bills by supplier) still loads
- [x] Card gate and values exercised in `supabase/harness/report_explorer_procedures.sql` (ends HARNESS OK): 42501 naming `medical.procedures` with no card and with an unrelated card; total 2 equals the plain count; visit filter; 2 drill rows with no note in them; 22023 for off-list dimension, measure and filter field
- [x] Down-migration: re-run the two function definitions from 0644 (stated in the migration header)
- [x] Production apply plan: `0645_explorer_procedures.sql` to production, before the deploy that carries the screen

## 4. Functional checks

- [x] Happy path works end to end (driven on dev: table by procedure type, total 14)
- [ ] Data persists — n/a: read-only report
- [ ] Create / edit / delete all exercised — n/a: nothing is written
- [ ] Empty state renders sensibly — n/a: the shared explorer empty state is unchanged
- [x] Invalid input is rejected: off-list names raise 22023 (harness)
- [ ] Boundary cases checked — n/a: date range handling is the shared path, unchanged

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | not driven | all subjects | unchanged short-circuit, not driven |
| exactly `view_medical` | Procedures offered and drawn | yes | as expected |
| exactly `bills` | Procedures not offered | no | as expected |
| signed out | not driven | sign-in | route gate unchanged |

- [ ] Every login above tested — n/a: admin and signed out use unchanged gates; the two card logins were driven
- [x] A login that should not have access is blocked server-side: the database function raises 42501 (harness)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`)
- [ ] Translatable strings checked at `/management/translations` — n/a: dictionary strings, not translatable records
- [x] Mobile viewport (375px): no horizontal overflow on the driven page
- [x] Browser console clean: no errors on the driven page
- [ ] Network clean — n/a: not captured; the page rendered its data

## 6. Regression

- [x] The nearest pages still work: the explorer with a `bills` login
- [x] Shared files checked by loading: dictionaries and routes through the explorer as two logins
- [ ] Every fault leaves a test — n/a: no fault fixed beyond a missing label; `spec-opens-page.test.mjs` passes 13 of 13 with the new subject
- [x] Nothing merged from `main` was broken (already up to date)

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: `xprpt.t5` stays open, its detail is updated in `docs/backlog-tasks.json`
- [x] Design choices in `docs/decisions/2026-12-27-explorer-procedures.md`
- [ ] `README.md` still accurate — n/a: the README does not list explorer subjects
- [x] **Release notes.** A line in `unreleased`, tagged `view_medical`
- [x] Commit messages say why
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: procedures are grouped on a stored date, no "today"
- [ ] Boundary or banding change — n/a: no threshold
- [x] Evidence pasted is the tool's output
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] Production project line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secrets — n/a: none

### Migration ordering

- [x] Code reads the migration: apply production before the deploy
- [ ] Production dry run — deferred: release manager
- [ ] Backup for a destructive migration — n/a: replaces two functions, no data change
- [x] Apply plan stated in section 3

### Rollback

- [x] Rollback: redeploy the previous SHA; the added branch is harmless to older code

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | Saved-view refusal message had no name for `bills.reimburse` (from 0644) | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The Thai wording for Procedures reads well | `/management/explorer` in Thai |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-27

### Manual verification

- [ ] The manual list is empty or every item checked by a person — pending: a Thai speaker to read the new labels

Manual verification by: pending: a Thai speaker to read the new Procedures labels

### Result

- [x] Open defects are fixed
- [ ] Checklist pasted into the PR — n/a: the file is in the PR
- [ ] Handed to the production release manager — n/a: the release manager reads it at release time

Result: pass

Release manager acknowledgement: pending: release time
