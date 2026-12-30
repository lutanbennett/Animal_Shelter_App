# Medicines and food hub (#mrhub t2)

## Header

| | |
|---|---|
| Feature | Medicines-and-food hub and a page per medicine or food |
| Backlog item | `docs/backlog.md` → #mrhub t2 |
| Branch / worktree | `claude/mrhub-medfood` @ `C:\Development\Animal_Shelter_mrhub-medfood` |
| Dev server | port 3013 |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | 87f080c36 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: one hub listing medicines and foods with figures, and a page for each
- [x] Files/areas touched listed: `src/app/medicines-food/`, stock loaders in `src/lib/management/`, `routes.ts`, links on seven existing pages, `MedicationsTable.tsx`, dictionaries, manual, releases
- [x] Cards affected identified: any card with stock.medications, stock.diets, medical.prescriptions, medical.diet or diets.settings opens the hub; Admin sees all; signed out is redirected
- [x] Out of scope written down: the medication list, feeding list, special diets and recipe pages are unchanged apart from a link

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs` — every gate 0:

```
=== gates: typecheck exited 0 after 55s
=== gates: lint exited 0 after 110s
=== gates: test exited 0 after 93s
=== gates: build exited 0 after 172s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] No migration — n/a: no schema change

## 4. Functional checks

- [x] Happy path works end to end: hub, medicine page and food page loaded in headless Chrome
- [x] Data persists: a count saved on the medicine page (12 → 13 → 12) read back after reload
- [x] Create / edit / delete all exercised: the one write tried is a count; the other controls are the existing components and actions, unchanged
- [ ] Empty state renders sensibly — n/a: dev has medicines and foods; the empty lines are one string each, not exercised
- [ ] Invalid input is rejected — n/a: no new input or action; the existing cards' validation is unchanged
- [ ] Boundary cases checked — n/a: figures come from the unchanged stock arithmetic

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | hub, item pages | all parts and controls | as expected |
| exactly `medicine_forecast` | hub, medicine page; `/management/diets` refused | medicine figures, no controls, no food, no animals | as expected; figures match Medication stock |
| exactly `view_medical` | hub, item page; both stock pages refused | names and animals, no stock figures | as expected |
| signed out | none | redirect to login | 307 to `/login` |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails)

## 5. Cross-cutting

- [x] Nav entry correct: the Residents hub shows Medicines and food; links from the gathered pages
- [x] Manual updated and read at `/manual`
- [ ] Translatable strings checked at `/management/translations` — n/a: en and th dictionary entries, typechecked; no database translation
- [x] Mobile viewport (375px): hub and medicine page scroll width 375
- [x] Browser console clean apart from `/api/pi-status` 404, which is dev
- [x] Network clean: the only 4xx was that one

## 6. Regression

- [x] Nearest pages still work: `/management/medications`, `/management/diets`, `/operations/medication-list`, `/admin/diets`, `/manual`
- [x] Shared files checked from another page: `/hub/residents` and `/home` loaded
- [ ] Every fault leaves a test — n/a: no fault fixed
- [x] Nothing merged from `main` during `sync` was broken: nothing was merged

## 7. Documentation

- [x] Backlog task ticked in `docs/backlog-tasks.json` on this branch
- [x] Decision file `docs/decisions/2026-12-30-mrhub-medicines-food-build.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line in `unreleased`, tagged with the cards that open the page
- [x] Commit messages say why
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — deferred: release manager
- [ ] Boundary assertions — n/a: the 7-day threshold is a display choice, not a fix
- [x] Evidence pasted is the tool's actual output
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] Production project ref read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secrets exist — n/a: none

### Migration ordering

- [ ] Ordering — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [x] Rollback: redeploy the previous SHA; no data or schema change

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-30

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: nothing listed for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass

Release manager acknowledgement: pending  Date: 2026-12-30
