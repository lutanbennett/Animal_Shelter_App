# Feature test plan — stbig-fold-z04wr

## Header

| | |
|---|---|
| Feature | Move #z04wr's 60,000 characters of notes verbatim to a decision file (#stbig t3) |
| Backlog item | `docs/backlog.md` → **#stbig** t3, ticked on the backlog branch with the item's new short text |
| Branch / worktree | `claude/stbig-fold-z04wr` @ `C:\Development\Animal_Shelter_stbig-fold-z04wr` |
| Dev server | n/a: docs only |
| PR | pending: not opened at this commit |
| Tested by / date | Claude / 2026-12-24 |
| Carries a migration? | no |
| Tested at SHA | pending: recorded in the PR body |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches the task — one decision file holding the unedited prose of #z04wr
- [x] Files/areas touched listed — `docs/decisions/2026-12-24-fold-z04wr.md` and this plan only in this PR
- [x] Roles affected identified — none; no app code
- [x] Out of scope written down — every other story; no task or decision changes

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — merged origin/main
- [ ] `node scripts/gates.mjs` — n/a: two markdown files, nothing to type, lint, test or build; CI runs on the PR
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface
- [ ] Data persists — n/a: no UI surface
- [ ] Create / edit / delete all exercised — n/a: no UI surface
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected — n/a: no UI surface
- [ ] Boundary cases checked — n/a: no UI surface

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| any | nothing changed | n/a | n/a |

- [ ] Every role above tested — n/a: no access change
- [ ] A login that should not have access is blocked server-side — n/a: no access change

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page
- [ ] Manual updated — n/a: no feature
- [ ] Translatable strings go through the translation path — n/a: none added
- [ ] Mobile viewport (375px) — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [ ] The pages nearest the change still work — n/a: docs only
- [ ] Any shared file touched checked from a second page — n/a: none
- [x] Nothing merged from main broke — branched from current origin/main, no code touched

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: item text is edited on the backlog branch, not in the PR
- [x] Decision file — `2026-12-24-fold-z04wr.md`
- [ ] `README.md` still accurate — n/a: untouched
- [ ] **Release notes.** — n/a: nobody in a shelter would notice a docs change
- [x] Commit messages say why
- [x] Claims were measured — sizes read from the backlog file by script

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: none
- [ ] **Boundary or banding change** — n/a: none
- [ ] **Evidence pasted is the tool's actual output** — deferred: release manager
- [ ] Public pages re-checked — n/a: none touched

### Deploy safety

- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Migration and reader ordering — n/a: no migration

### Rollback

- [x] Rollback position stated — docs only; revert the files

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | info | none | n/a |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Republish the backlog page after sync | planner |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-24

### Manual verification

- [ ] Manual list checked by a person — n/a: nothing to look at

Manual verification by: n/a: docs only

### Result

- [x] Open defects are fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
