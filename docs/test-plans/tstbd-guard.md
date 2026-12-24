# Feature test plan — tstbd-guard

## Header

| | |
|---|---|
| Feature | `deploy.mjs --env test` accepts a detached HEAD equal to `origin/main` |
| Backlog item | `docs/backlog.md` → #tstbd (closed; t2 was the last task) |
| Branch / worktree | `claude/tstbd-guard` @ `C:\Development\Animal_Shelter_tstbd-guard` |
| Dev server | not started — no UI surface |
| PR | pending: number assigned on creation |
| Tested by / date | Claude / 2026-12-24 |
| Carries a migration? | no |
| Tested at SHA | `444ac18c3` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — the test deploy guard passes a detached HEAD whose commit equals a freshly fetched origin/main
- [x] Files/areas touched listed — `scripts/lib/test-deploy-guard.mjs`, its test, `scripts/deploy.mjs`, backlog files, a decision file
- [ ] Cards affected identified — n/a: deploy tooling, no card or page touched
- [x] Anything explicitly **out of scope** written down — production and UAT use the separate GUARDED path, untouched; no deploy was run

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — n/a: branch cut from current origin/main minutes earlier, nothing to merge
- [x] `node scripts/gates.mjs` ends with every gate 0:

```
=== gates: typecheck exited 0 after 211s
=== gates: lint exited 0 after 210s
=== gates: test exited 0 after 118s
=== gates: build exited 0 after 399s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on main — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised in a harness — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — `node --test scripts/lib/test-deploy-guard.test.mjs`: 8 pass (clean main; detached equal passes; detached other refuses; detached dirty refuses; named branch at main's tip refuses; --allow-branch)
- [ ] Data persists — n/a: no UI surface, no data
- [ ] Create / edit / delete — n/a: no UI surface
- [ ] Empty state — n/a: no UI surface
- [x] Invalid input is rejected — a detached HEAD at another commit and a dirty tree both return a problem (tests)
- [x] Boundary cases checked — a branch whose tip equals origin/main is still refused; missing head/originMain never passes a detached HEAD

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a | n/a | n/a — no app surface |
| signed out | n/a | n/a | n/a — no app surface |

- [ ] Every login above tested — n/a: a command-line script, not an app page
- [ ] A login that should not have access is blocked server-side — n/a: a command-line script

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI
- [ ] Manual updated — n/a: no UI
- [ ] Translatable strings — n/a: no UI
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [x] The pages nearest the change still work — the only caller is the test branch of `deploy.mjs`; the production/UAT branch above it was not edited
- [ ] Any shared file touched checked from a second page — n/a: no shared app file touched
- [x] **Every fault leaves a test.** `scripts/lib/test-deploy-guard.test.mjs`
- [x] Nothing merged from main during sync was broken — nothing merged in

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` — #tstbd ticked, its tasks removed (finished story leaves the file)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-24-test-deploy-accepts-detached-main.md`
- [x] `README.md` still accurate — it does not describe this guard
- [ ] **Release notes.** n/a: a deploy script, nobody in a shelter or Admin would notice
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned** — the 8 tests ran; the end-to-end `--plan` run is left for after merge

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — n/a: tooling only, no deploy was run (brief forbids it)
- [ ] Smoke-tested on test.lannacare.org — n/a: tooling only
- [ ] Timezone-sensitive behaviour proved — n/a: nothing derives a date
- [ ] Boundary or banding change — n/a: no threshold
- [ ] Evidence pasted is the tool's actual output — n/a: gate lines above are unedited
- [ ] Public pages re-checked — n/a: public site untouched

### Deploy safety

- [ ] Production deploy line read — n/a: no deploy
- [ ] strip-baked-env seen — n/a: no deploy
- [ ] New secret/env var — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code that reads it — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated — revert the PR; the guard only decides whether a test deploy starts, it changes no data

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | info | End-to-end `deploy.mjs --env test --plan` from a detached checkout of origin/main cannot be run before merge (the change is not in origin/main yet) | accepted — run once after merge, result in the PR |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-24

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: command-line tooling, nothing to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR links it
- [ ] Handed to the production release manager — n/a: no deploy

Result: pass

Release manager acknowledgement: n/a: not yet released
