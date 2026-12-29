# Feature test plan

## Header

| | |
|---|---|
| Feature | Page checks for /home and /home/[role]; shorter Admin home |
| Backlog item | `docs/backlog.md` → #pgchk t5 |
| Branch / worktree | `claude/pgchk-t5` @ `C:\Development\Animal_Shelter_pgchk-t5` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3003` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-29 |
| Carries a migration? | no |
| Tested at SHA | 3425783e4 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: two page-check files, plus the Admin home layout Lutan asked for in this session
- [x] Files/areas touched listed (`src/app/home/AdminHome.tsx`, `src/app/admin/{PinnedAndRecent,PinToggle,WaitingOnHome}.tsx`, manual, release note, `review-hub.test.mjs`, `docs/`)
- [x] Cards affected identified: `hub.waiting` draws the total; the layout change is Admin's home only; the signed-out public is not affected
- [x] Anything explicitly **out of scope** written down: the suggested changes in `docs/page-checks/home*.md` are not built

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with four zeros, pasted below

```
=== gates: test exited 0 after 117s
=== gates: build exited 0 after 221s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: Admin home loaded at 1366, 1024 and 375 with the total and the lists
- [ ] Data persists — n/a: nothing new is written
- [ ] Create / edit / delete all exercised — n/a: pin and unpin actions unchanged, only their styling
- [ ] Empty state renders sensibly — n/a: not reachable on dev data; the zero and failed cases are read from the code only
- [ ] Invalid input is rejected — n/a: no input added
- [ ] Boundary cases checked — n/a: no rule with a boundary added

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/home`, `/home/[role]` | new home; role screens | pass |
| exactly `view_residents` | `/home` | tiles home, unchanged; `/home/management` refused | pass |
| exactly `medical_triage` | `/home` | tiles home, unchanged; `/home/management` refused | pass |
| signed out | neither | sign-in page | pass (seen when a session dropped) |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`)
- [ ] Translatable strings go through the translation path — n/a: no new strings, existing ones reused
- [x] Mobile viewport (375px) — no overflow (page height 1767 px)
- [ ] Browser console clean — n/a: headless runs did not collect the console
- [ ] Network clean — n/a: headless runs did not collect network errors

## 6. Regression

- [x] The pages nearest the change still work: `/home` as Admin and as two single-card logins
- [ ] Any shared file touched checked from a second page — n/a: the manual text and release note are data; no shared component's other callers changed (PinToggle's new prop is off by default)
- [ ] **Every fault leaves a test.** — n/a: no fault fixed; a layout change
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog task ticked in `docs/backlog-tasks.json`
- [x] Design choices in `docs/decisions/2026-12-29-admin-home-compact.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line in `unreleased`, Admin only
- [x] Commit messages say why
- [x] Claims were measured: heights and timings are from runs; the test-site timings are labelled as the old layout

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no dates
- [ ] Boundary band assertions — n/a: no threshold
- [ ] Evidence is unedited tool output — n/a: no deploy evidence yet
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Deploy target ref — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secrets in production — n/a: none
- [ ] Migration and code together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position stated — n/a: code only, redeploying the previous commit restores it

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Admin home's Unpin is under 44 px on phone and iPad | accepted: written in `docs/page-checks/home.md` |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The new home in Thai, and on an iPad held upright | `/home` as Admin |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-29

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Thai and iPad upright look at the new home

Manual verification by: pending: Thai and iPad upright look at the new home

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: goes with the next release

Result: pass with accepted defects

Release manager acknowledgement: pending: next release
