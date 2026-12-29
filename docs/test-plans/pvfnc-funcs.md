# Test plan: public-views skips another branch's functions; no answer is not public

## Header

| | |
|---|---|
| Feature | public-views: foreign-branch functions skipped; unanswered requests inconclusive |
| Backlog item | `docs/backlog.md` → `#pvfnc` t1, t2 |
| Branch / worktree | `claude/pvfnc-funcs` @ `C:\Development\Animal_Shelter_pvfnc-funcs` |
| Dev server | n/a: scripts only, no page |
| PR | opened after this commit |
| Tested by / date | Claude / 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | fc0284da0 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: `check-public-views.mjs` skips an anon function only another branch's migration grants, and reports an unanswered request as inconclusive
- [x] Files/areas touched listed: `scripts/check-public-views.mjs`, `scripts/check-public-view-owner.mjs`, `scripts/check-public-views-noanswer.test.mjs`, `scripts/lib/public-view-owner.mjs`, `scripts/lib/no-answer.mjs`, `docs/`
- [ ] Cards affected identified — n/a: a CI script, no card or login changes
- [x] Anything explicitly **out of scope** written down: the headerless-read loop is unchanged (decision file, *Not done*)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with four exit codes of `0`

```
=== gates: typecheck exited 0 after 15s
=== gates: lint exited 0 after 203s
=== gates: test exited 0 after 150s
=== gates: build exited 0 after 84s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: against dev, `public-views: 816 assertions, all ok`, exit 0
- [ ] Data persists — n/a: the check writes nothing
- [ ] Create / edit / delete all exercised — n/a: no such feature
- [ ] Empty state renders sensibly — n/a: no UI
- [x] Invalid input is rejected: a scratch copy without `public_drive_files` in the allow-list FAILed against dev (exit 1, "already on main (0662…)")
- [x] Boundary cases checked: a proxy to dev answering 503 to one refused write gave `812 assertions, 1 INCONCLUSIVE`, exit 3; 20 foreign/own cases in `check-public-view-owner.mjs` all ok
- [ ] Role access matrix: every login tested — n/a: no page, card or login changes; anon is the subject and is covered above
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changes

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI
- [ ] Manual updated — n/a: nothing a shelter user does changes
- [ ] Translatable strings — n/a: none
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [x] The nearest behaviour still works: `check-public-views-cause.test.mjs` and `anon-privileges.test.mjs` pass; the view skip cases still pass
- [ ] Any shared file touched checked from a second page — n/a: no app shared file touched
- [x] **Every fault leaves a test.** `scripts/check-public-view-owner.mjs` (functions) and `scripts/check-public-views-noanswer.test.mjs` (no answer)
- [x] Nothing merged from `main` during `sync` was broken: sync found nothing to merge

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Non-obvious design choices added: `docs/decisions/2026-12-30-public-views-functions.md`
- [x] `README.md` still accurate (it does not describe this rule)
- [ ] **Release notes.** — n/a: a CI script; nobody using the app, Admin included, would notice
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decisions were measured: the #2928 log was read, and each direction run

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — n/a: nothing in the Worker bundle changes
- [ ] Smoke-tested on test — n/a: nothing deployed changes
- [ ] Timezone behaviour — n/a: no date logic
- [ ] Boundary assertions cover both sides — n/a: no band or threshold a user meets
- [ ] Evidence is tool output, unedited — n/a: no deployed evidence
- [ ] Public pages re-checked — n/a: no page changes
- [ ] Production project ref read — n/a: no deploy needed for this change
- [ ] strip-baked-env seen — n/a: no deploy needed for this change
- [ ] New secrets exist in production — n/a: no new secret
- [ ] Migration ordering — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — n/a: a CI script; revert the PR

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | `probableCause` crashed the run where `origin/main` is not fetched (CI test job, run 52580285240) | fixed, with an assertion in `check-public-view-owner.mjs` |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-30

- [ ] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: a CI script with no surface to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: the PR is opened after this commit
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass

Release manager acknowledgement: n/a: nothing to deploy
