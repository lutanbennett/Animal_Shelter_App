# Feature test plan: diets-rounding

## Header

| | |
|---|---|
| Feature | Feeding amounts round up; diet servings explained as per day |
| Backlog item | `docs/backlog.md` → #fdrnd (t1, t2), #srvdy (t1, t2) |
| Branch / worktree | `claude/diets-rounding` @ `C:\Development\Animal_Shelter_diets-rounding` |
| Dev server | port 3002 |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-31 |
| Carries a migration? | no |
| Tested at SHA | a2639ce43 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: feeding lists round amounts up, and the servings boxes say they are a day's total and show each size per meal.
- [x] Files/areas touched listed: `src/lib/diets/`, `/operations/feeding-list`, `/medical/diets`, `/admin/diets/[id]`, en/th/lo wording, manual, release notes
- [x] Cards affected identified: display only for holders of `view_medical`, `medical_records`, `record_vet_care` (lists) and `diet_settings` (servings screen); no access changes
- [x] Anything explicitly **out of scope** written down: the portion tag, the recipe screen's own amounts and Purchasing are not rounded

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`, every `<N>` `0`

```
=== gates: typecheck exited 0 after 95s
=== gates: lint exited 0 after 167s
=== gates: test exited 0 after 154s
=== gates: build exited 0 after 259s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: driven in headless Chrome on dev (feeding list by zone, by enclosure and plate by dog, special diets, a recipe page)
- [ ] Data persists — n/a: nothing new is saved; the changes are display only
- [ ] Create / edit / delete all exercised — n/a: no write path changed
- [ ] Empty state renders sensibly — n/a: empty states are unchanged
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: saving servings is unchanged; the per-meal line is hidden for a blank or negative box
- [x] Boundary cases checked: exact 7 from a float sum, totals under 1, grams, in `servings.test.mjs`

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | the three screens | amounts and wording as above | pass |

- [ ] Every login above tested — n/a: no access rule changed; only admin was needed to read the screens
- [ ] A login that should not have access is blocked server-side — n/a: page guards are untouched

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`) and `/manual` loads
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: these are built-in app strings, typed in the en, th and lo dictionaries, not shelter content
- [x] Mobile viewport (375px) — no sideways overflow on the three screens and `/manual`
- [x] Browser console clean apart from a 404 from `/api/pi-status`, a dev-only route this change does not touch
- [x] Network clean apart from that same `/api/pi-status` 404

## 6. Regression

- [x] The pages nearest the change still work: feeding list, special diets, recipe page
- [x] Any shared file touched checked from a second page: `/manual` loaded
- [x] **Every fault leaves a test.** `src/lib/diets/servings.test.mjs` covers the rounding
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch, finished tasks removed from `backlog-tasks.json`
- [x] Non-obvious design choices added: `docs/decisions/2026-12-31-feeding-amounts-round-up.md`
- [ ] `README.md` still accurate — n/a: the README does not describe these amounts
- [x] **Release notes.** Two lines in `unreleased`, tagged by card
- [x] Commit messages say why
- [x] Claims in commit messages and decisions were measured

## 8. Pre-production gate

- [ ] Tested build and deployed checks — deferred: release manager
- [ ] Deploy safety — deferred: release manager
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback position stated — deferred: release manager (no schema; a redeploy of the previous commit undoes it)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The new Thai wording (machine draft) | `/admin/diets/<a diet>` and the feeding list footnote, in Thai |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-31

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: a Thai speaker to read the new Thai

Manual verification by: pending: a Thai speaker to read the new Thai

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links this file
- [ ] Handed to the production release manager — n/a: the release manager reads this file from the PR

Result: pass
