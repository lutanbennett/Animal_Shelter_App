# Feature test plan

## Header

| | |
|---|---|
| Feature | Menu recurring-jobs number and Admin Home load less |
| Backlog item | `docs/backlog.md` → #pgown t7 (partly), t8 |
| Branch / worktree | `claude/pgown-menu` @ `C:\Development\Animal_Shelter_pgown-menu` |
| Dev server | `http://localhost:3007` |
| PR | to be opened |
| Tested by / date | Claude, 2026-12-31 |
| Carries a migration? | no |
| Tested at SHA | 4f582b402 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — Admin Home loads the assistant lists on first use and only the required setup facts; the menu number reads less (t7 only partly, see the decision file)
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — `NavPane.tsx`, `lib/my-tasks/`, `lib/recurring-jobs/queries.ts`, `AdminHome.tsx`, `components/assistant/`, `lib/onboarding/facts.ts`, `lib/google/drive-check-once.ts`, `DriveStatus.tsx`, `releases.ts`
- [x] Cards affected identified, plus whether admin and the signed-out public are affected — no card's access changes; the menu number is computed the same way for every login; Home changes are Admin's only; signed out unaffected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — t7's full fix needs a SQL function (migration)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate 0

```
=== gates: typecheck exited 0 after 15s
=== gates: lint exited 0 after 126s
=== gates: test exited 0 after 101s
=== gates: build exited 0 after 65s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `apply-migrations.mjs --status` reviewed — n/a: no migration
- [ ] `apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — menu badge 7 before and after on the same fixture (6 open dates plus 1 existing); Admin Home text identical; "where is Test 2" and "go to bills" work from the Home box
- [ ] Data persists — n/a: nothing is written by this change
- [ ] Create / edit / delete all exercised — n/a: read-only change
- [x] Empty state renders sensibly (no rows yet) — a login holding only the assistant card loads Home and My tasks
- [ ] Invalid input is rejected — n/a: no new input
- [ ] Boundary cases checked — n/a: date and rule logic unchanged; only which rows are read
- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails) — assistant-only login on `/admin/setup` lands on `/no-access`; signed out `/home` redirects to `/login`

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/home`, `/my`, `/admin/setup`, `/assistant` | all | pass |
| exactly `assistant` | `/home`, `/my`, `/assistant`; not `/admin/setup` | as before | pass |
| signed out | none | sent to `/login` | pass |

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no entry added or removed
- [ ] Manual updated — n/a: nothing a user does differently
- [ ] Translatable strings go through the translation path — n/a: no new interface strings
- [x] Mobile viewport (375px) — no horizontal overflow on the four pages
- [x] Browser console clean — only `/api/pi-status` 404, which is what dev does without a Pi
- [x] Network clean — same single 404

## 6. Regression

- [x] The pages nearest the change still work — `/home`, `/my`, `/admin/setup`, `/assistant`, `/bills`
- [x] Any shared file touched checked from a second page — `/assistant` uses the same conversation component; `/admin/setup` uses the setup facts
- [ ] Every fault leaves a test — n/a: a loading change, no fault fixed
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item: t8 ticked and t7 annotated in `docs/backlog-tasks.json`; the story stays open
- [x] Non-obvious design choices added as a new file in `docs/decisions/`
- [ ] `README.md` still accurate — n/a: nothing it describes changed
- [x] **Release notes.** An Admin-only line added to `unreleased`
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decisions were measured, not reasoned.**

## 8. Pre-production gate

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — deferred: release manager
- [ ] Boundary or banding assertions — deferred: release manager
- [ ] Evidence pasted is the tool's actual output — deferred: release manager
- [ ] Public pages re-checked — deferred: release manager
- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secrets exist in production — deferred: release manager
- [ ] Migration before code — deferred: release manager
- [ ] Production dry-run of migrations — deferred: release manager
- [ ] Backup before destructive migration — deferred: release manager
- [ ] Apply plan stated — deferred: release manager
- [ ] Rollback position stated — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | #pgown t7 only partly met: history is still read | accepted; needs a migration |

## Left for manual verification

None. Every check that needs a screen was driven in headless Chrome.

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-31

### Manual verification

- [ ] The manual list above is empty — n/a: nothing listed for a person to look at

Manual verification by: n/a: nothing left for a person to check

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: the PR is opened after this commit
- [ ] Handed to the production release manager — pending: at the next release

Result: pass with accepted defects
