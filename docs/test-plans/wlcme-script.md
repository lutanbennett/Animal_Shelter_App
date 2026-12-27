# Feature test plan

## Header

| | |
|---|---|
| Feature | Welcome video script, English and Thai, for Lutan to approve |
| Backlog item | `docs/backlog.md` → `#wlcme` t2 |
| Branch / worktree | `claude/wlcme-script` @ `C:\Development\Animal_Shelter_wlcme-script` |
| Dev server | not started: no app code |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-27 |
| Carries a migration? | no |
| Tested at SHA | 3f5ae7a94 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a script document of about three minutes, for Lutan to approve before anything is recorded
- [x] Files/areas touched listed: `docs/onboarding/welcome-video-script.md`, `docs/backlog-tasks.json` (detail of `#wlcme` t2), this plan
- [ ] Cards affected identified — n/a: a document only, no card behaves differently
- [x] Anything explicitly **out of scope** written down: recording and captions (t3), the panel link (t4), `src/`, `worker/`, migrations

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [ ] `node scripts/gates.mjs` ends with all four gates at 0 — n/a: only documents changed, so the script skipped all four, printing `gates: typecheck=skipped lint=skipped test=skipped build=skipped`
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

- [ ] Happy path works end to end — n/a: a script document, no UI surface
- [ ] Data persists — n/a: nothing is saved
- [ ] Create / edit / delete all exercised — n/a: no UI surface
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected with a readable message — n/a: no input
- [ ] Boundary cases checked — n/a: no code

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| none | no page changes | nothing to test | not tested |

- [ ] Every login above tested — n/a: a script document, no UI surface
- [ ] A login that should not have access is blocked server-side — n/a: no route or action changes

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: nothing in the app changes
- [ ] Translatable strings go through the translation path — n/a: the Thai is in a document, marked unread by a Thai speaker
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [ ] The pages nearest the change still work — n/a: no page changes
- [ ] Any shared file touched checked from a second page — n/a: no shared code touched
- [ ] **Every fault leaves a test.** — n/a: fixes no fault
- [x] Nothing merged from `main` during `sync` was broken by this branch: the merge brought only backlog files, and the backlog checks passed

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: `#wlcme` t2 closes only on Lutan's yes; the file's path is added to its detail
- [ ] Non-obvious design choices added in `docs/decisions/` — n/a: the script records its own choices in its opening notes
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: a document in the repo that no user or Admin can see in the app
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages were measured, not reasoned.** Screen words, routes and the step order were read from the dictionaries, the pages and `steps.ts`

## 8. Pre-production gate

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — n/a: nothing deployable changes
- [ ] Smoke-tested on `test.lannacare.org` — n/a: nothing deployable changes
- [ ] Timezone-sensitive behaviour proved — n/a: no code
- [ ] Boundary or banding assertions cover both edges — n/a: no code
- [ ] Evidence pasted is the tool's actual output — n/a: no deploy evidence
- [ ] Public pages re-checked after a cache purge — n/a: no public page changes
- [ ] `deploy: production` line read and the ref matches production — n/a: nothing deployable changes
- [ ] `strip-baked-env` line seen — n/a: nothing deployable changes
- [ ] Any new secret/env var exists in production — n/a: none added
- [ ] Migration and code ordering — n/a: no migration
- [ ] Production migration dry run — n/a: no migration
- [ ] Production backup for a destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration
- [ ] Rollback position stated — n/a: a document only; reverting the commit is the whole rollback

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Lutan reads the script and says yes or asks for changes | `docs/onboarding/welcome-video-script.md` |
| 2 | A Thai speaker reads the Thai before anything is recorded | the same file |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-27

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan's yes on the script, and a Thai speaker's reading

Manual verification by: pending: Lutan's yes on the script, and a Thai speaker's reading

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: the PR is opened after this commit
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass

Release manager acknowledgement: pending: nothing to deploy
