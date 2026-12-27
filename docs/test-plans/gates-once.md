# Feature test plan

## Header

| | |
|---|---|
| Feature | Briefs tell a stream to run the gates once, and after a clean sync to let CI check the new head |
| Backlog item | none: Lutan's direct instruction, 2026-12-27 ("Yes, change it") |
| Branch / worktree | `claude/gates-once` @ `C:\Development\Animal_Shelter_gates-once` |
| Dev server | not started: no app code |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-27 |
| Carries a migration? | no |
| Tested at SHA | 093976e68 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what was asked for: streams stop re-running all four gates after a clean sync, and CI's run on the new head is the check
- [x] Files/areas touched listed: `.claude/skills/plan-day/brief-blocks.md` (block I), `docs/decisions/2026-12-27-gates-once-then-ci.md`, this plan
- [ ] Cards affected identified — n/a: process documents only, no card behaves differently
- [x] Anything explicitly **out of scope** written down: CI, `gates.mjs`, merge-on-green and `CLAUDE.md` are unchanged

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — the branch was cut from `origin/main` minutes before this commit
- [ ] `node scripts/gates.mjs` ends with all four gates at 0 — n/a: only documents changed, so the four code gates do not apply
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

- [ ] Happy path works end to end — n/a: a process document, no UI surface
- [ ] Data persists — n/a: nothing is saved
- [ ] Create / edit / delete all exercised — n/a: no UI surface
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected with a readable message — n/a: no input
- [ ] Boundary cases checked — n/a: no code

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| none | no page changes | nothing to test | not tested |

- [ ] Every login above tested — n/a: a process document, no UI surface
- [ ] A login that should not have access is blocked server-side — n/a: no route or action changes

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: nothing in the app changes
- [ ] Translatable strings go through the translation path — n/a: no app text
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [ ] The pages nearest the change still work — n/a: no page changes
- [ ] Any shared file touched checked from a second page — n/a: no shared code touched
- [ ] **Every fault leaves a test.** — n/a: fixes no code fault
- [x] Nothing merged from `main` during `sync` was broken by this branch: the branch holds only the two documents and this plan

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: no backlog item; a direct instruction from Lutan
- [x] Non-obvious design choices added in `docs/decisions/`: `2026-12-27-gates-once-then-ci.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: a process document no user or Admin can see in the app
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages were measured, not reasoned.** The gate timings were averaged from the logged `gates:` lines on this PC, and the absence of a re-run rule was read from `brief-blocks.md` and `CLAUDE.md`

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
- [ ] Rollback position stated — n/a: documents only; reverting the commit is the whole rollback

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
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

Automated checks by: Claude  Date: 2026-12-27

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — n/a: nothing to look at, process documents only

Manual verification by: n/a: process documents only, nothing to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: the PR is opened after this commit
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass

Release manager acknowledgement: n/a: nothing to deploy
