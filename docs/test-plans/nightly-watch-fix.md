# Feature test plan

## Header

| | |
|---|---|
| Feature | Nightly watch no longer crashes on a green night |
| Backlog item | `docs/backlog.md` → `#shrec` (t6 stays open) |
| Branch / worktree | `claude/nightly-watch-fix` @ `C:\Development\Animal_Shelter_nightly-watch-fix` |
| Dev server | n/a: a CI script, no page |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-19 |
| Carries a migration? | no |
| Tested at SHA | this commit |

## 1. Scope and risk

- [x] Change is described in one sentence: the watcher does nothing on a green night with no open issue, instead of calling `gh` with no issue number
- [x] Files/areas touched: `scripts/nightly-watch.mjs`, its test, one decision file, this plan
- [ ] Cards affected — n/a: no code and no access rule changes
- [x] Out of scope: the workflow file and the checks it watches

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — n/a: branched from origin/main minutes before this commit, script only
- [x] `node scripts/gates.mjs`: typecheck=skipped lint=0 test=0 build=skipped (no TypeScript or build input changed)
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] All of section 3 — n/a: no migration

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no app surface
- [ ] Data persists — n/a: no app surface
- [ ] Create / edit / delete all exercised — n/a: no app surface
- [ ] Empty state renders sensibly — n/a: no app surface
- [ ] Invalid input is rejected — n/a: no app surface
- [ ] Boundary cases checked — n/a: no app surface

### Role access matrix

- [ ] Every login above tested — n/a: no app surface
- [ ] A login that should not have access is blocked server-side — n/a: no app surface

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no app surface
- [ ] Manual updated — n/a: no app surface
- [ ] Translatable strings — n/a: no app surface
- [ ] Mobile viewport — n/a: no app surface
- [ ] Browser console clean — n/a: no app surface
- [ ] Network clean — n/a: no app surface

## 6. Regression

- [ ] The pages nearest the change still work — n/a: no app surface
- [ ] Any shared file touched checked from a second page — n/a: no shared file touched
- [ ] Nothing merged from main during sync was broken — n/a: no sync, script only

## 7. Documentation

- [ ] Backlog item ticked — n/a: t6 waits on a red nightly run
- [x] Non-obvious design choices added in docs/decisions/2026-12-19-nightly-watch-green-night-crash.md
- [ ] `README.md` still accurate — n/a: not affected
- [ ] **Release notes.** — n/a: a CI script nobody using the app sees
- [x] Commit messages say why, not just what
- [x] Claims were measured, not reasoned: the crashing case was rerun with the real `gh`, and every decision is asserted in a test

## 8. Pre-production gate

- [ ] All of section 8 — n/a: nothing deploys; a CI script

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| — | nothing: the next nightly run shows it on GitHub | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-19

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR links this file
- [ ] Handed to the production release manager — n/a: nothing deploys

Result: pass

Release manager acknowledgement: n/a: nothing deploys
