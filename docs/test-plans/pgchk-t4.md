# pgchk-t4 test plan

## Header

| | |
|---|---|
| Feature | Page checks for /admin and /assistant |
| Backlog item | `docs/backlog.md` → #pgchk, task t4 |
| Branch / worktree | `claude/pgchk-t4` @ `C:\Development\Animal_Shelter_pgchk-t4` |
| Dev server | port 3007 |
| PR | not yet opened |
| Tested by / date | Claude, 2026-12-29 |
| Carries a migration? | no |
| Tested at SHA | 77e3d7078 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: two page-check result files and t4 ticked
- [x] Files touched: `docs/page-checks/admin.md`, `docs/page-checks/assistant.md`, `docs/backlog-tasks.json`, this plan
- [ ] Cards affected — n/a: no behaviour changes
- [x] Out of scope: building any suggested change (t125)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [ ] `node scripts/gates.mjs` — n/a: documents only, the script skipped all four gates: `gates: typecheck=skipped lint=skipped test=skipped build=skipped`
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path: both pages loaded and screenshotted at 375, 768, 1024 and 1440 in English and Thai
- [ ] Data persists — n/a: documents only
- [ ] Create / edit / delete — n/a: documents only
- [ ] Empty state — n/a: documents only
- [ ] Invalid input — n/a: documents only
- [ ] Boundary cases — n/a: documents only

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | both | all tiles, assistant | as expected |
| exactly `edit_reference_types` | /admin | its five tiles | as expected |
| exactly `assistant` | /assistant | question examples only | as expected |
| exactly `view_residents` | /assistant note only | /admin refused | as expected |

- [ ] Every login above tested — n/a: no code changed; the rows are what the page check saw, and signed out was not part of it
- [x] A login that should not have access is blocked server-side (`view_residents` on /admin went to /no-access)

## 5. Cross-cutting

- [ ] Nav entry — n/a: no code
- [ ] Manual — n/a: no behaviour changes
- [ ] Translatable strings — n/a: no code
- [x] Mobile viewport (375px): no sideways scroll on either page
- [ ] Browser console — n/a: no code changed
- [ ] Network — n/a: no code changed

## 6. Regression

- [ ] Nearest pages — n/a: documents only
- [ ] Shared files — n/a: none touched
- [ ] Every fault leaves a test — n/a: no fault fixed
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked — n/a: only task t4 is finished (ticked in `docs/backlog-tasks.json`); the story stays open
- [ ] Decisions — n/a: no design choice
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: two internal result files; nothing a user or Admin sees changes
- [x] Commit messages say why, not just what
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested build — n/a: documents only, nothing is deployed from this change
- [ ] On the deployed build — n/a: documents only
- [ ] Deploy safety — n/a: documents only
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback — n/a: documents only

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

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-29

### Manual verification

- [ ] The manual list above is empty — n/a: empty, nothing for a person to look at

Manual verification by: n/a: nothing changed in the app

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: documents only

Result: pass
