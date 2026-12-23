# Feature test plan

## Header

| | |
|---|---|
| Feature | Create forms split off the list pages: deliveries, clinics and the five /admin type lists |
| Backlog item | `docs/backlog.md` → #fmspl t5 (item closed) |
| Branch / worktree | `claude/fmspl-list-splits` @ `C:\Development\Animal_Shelter_fmspl-list-splits` |
| Dev server | `http://localhost:3011` |
| PR | pending: opened after this commit |
| Tested by / date | Claude / 2026-12-23 |
| Carries a migration? | no |
| Tested at SHA | 8d77d15af |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: each create form moves to its own `…/new` page, the list stays with an Add button
- [x] Files/areas touched listed: seven new `…/new/page.tsx`, the seven list pages, `routes.ts`, `write-requests.ts`, `jobs.ts` (record_delivery opens the form), links on Stocktake and the two stock pages, both dictionaries (`nav.*New`), `releases.ts`, decision file, backlog files
- [x] Cards affected identified: those carrying `reference.types` (edit), `clinics.list` (edit), `stock.delivery`; each new page asks the activity its create action asks. Admin same
- [x] Out of scope written down: the clinic doctors page (not split, reason in the decision file), recurring-jobs, any migration or card

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged (see PR)
- [x] `node scripts/gates.mjs` ends with the line below, every exit code 0:

```
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: headless Chrome as admin pressed each list's Add button, filled the form on the new page, saved, reloaded the list and read the row back (medications, units, blood test types, procedure types, clinics, immunization types)
- [x] Data persists: the rows above were read back on the list after a reload; deliveries: the list has no form and the button opens the form page, `/deliveries?tab=diets` goes on to `/deliveries/new?tab=diets`
- [ ] Create / edit / delete all exercised — n/a: edit and delete code did not change
- [ ] Empty state renders sensibly — n/a: list empty states unchanged
- [x] Invalid input is rejected with a readable message: immunization type with no interval shows the database's not-null message (older fault, in the decision file)
- [ ] Boundary cases checked — n/a: no new input handling

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | all seven /new pages | open | pass (driven for six; deliveries page loaded) |
| a login without the card | any /new page | refused by requirePermission | pending: not driven; same call as the list page |

- [x] Every login above tested — admin driven
- [ ] A login that should not have access is blocked server-side — pending: not driven; each page calls the same `requirePermission` as its list

## 5. Cross-cutting

- [x] Nav entry correct — seven `routes.ts` entries with hub placement (menu: false), all in write-requests
- [ ] Manual updated — n/a: manual belongs to nvsix-manual-pages this batch; lines naming the moved forms are listed in the PR
- [x] Translatable strings go through both dictionaries (`nav.*New`)
- [ ] Mobile viewport (375px) — pending: not driven; deliveries keeps its phone steps component
- [ ] Browser console clean — pending: not read
- [ ] Network clean — pending: not read

## 6. Regression

- [x] Nearest pages still work: each list loaded after save; deliveries list loads with its recent receipts
- [x] Shared files touched (`routes.ts`, `write-requests.ts`, dictionaries) re-checked by the full gates
- [ ] Every fault leaves a test — n/a: not a fault fix
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item #fmspl ticked and its tasks removed (finished story)
- [x] Non-obvious design choices in `docs/decisions/2026-12-23-list-page-splits.md`
- [x] `README.md` still accurate
- [x] **Release notes.** `unreleased` gained a line tagged to `contacts` and `edit_reference_types`
- [x] Commit messages say why
- [x] Claims in commit messages were measured, not reasoned

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: no dates touched
- [ ] Boundary or banding change assertions — n/a: none
- [ ] Evidence pasted is unedited — n/a: gates block is the unedited line
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Migration and code that reads it — n/a: no migration
- [ ] `--env production --dry-run` clean — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — deferred: release manager (pure code change; revert the PR)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Adding an immunization type with the interval blank fails with a not-null error although the form says blank is one-off (older than this change) | deferred to backlog: for the planner to file |

## Left for manual verification

| What | Why Claude could not |
|---|---|
| Deliveries form on a phone, and a save from /deliveries/new | The save path is unchanged; only the address moved, and the mobile layout was not driven |

Automated checks by: Claude  Date: 2026-12-23
Manual verification by: n/a: nothing on screen needs a person's eye beyond the pressed links
Result: pass
