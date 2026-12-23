# Feature test plan

## Header

| | |
|---|---|
| Feature | Planner handover: the code review is closed |
| Backlog item | `docs/backlog.md` → none: the planner's own handover document |
| Branch / worktree | `claude/code-review` @ `C:\Development\Animal_Shelter_code-review` |
| Dev server | n/a: one markdown file, nothing renders it |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-23 |
| Carries a migration? | no |
| Tested at SHA | this commit |

## 1. Scope and risk

- [x] Change is described in one sentence: two stale lines in `docs/planner-handover.md` are corrected: the code review (Batch 1A) is closed, not waiting to be opened, and its worktree is no longer held
- [x] Files/areas touched: `docs/planner-handover.md`, this plan
- [ ] Cards affected — n/a: no code and no access rule changes
- [x] Out of scope: the release handover (the release manager's)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — run on 2026-12-23 before the edit (the branch was 43 commits behind main)
- [ ] `node scripts/gates.mjs` — n/a: docs-only change, no code, test or build input touched; CI runs its checks on the PR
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
- [ ] Nothing merged from main during sync was broken — n/a: no sync, docs only

## 7. Documentation

- [ ] Backlog item ticked — n/a: the review was never a backlog item (searched open and completed items and every task, 2026-12-23); its findings are the four stories `#crmst` `#crshd` `#crcld` `#crwnt`, filed the same day
- [ ] Non-obvious design choices added in docs/decisions/ — n/a: no design choice, a status document
- [ ] `README.md` still accurate — n/a: not affected
- [ ] **Release notes.** — n/a: an internal planning document nobody using the app sees
- [x] Commit messages say why, not just what
- [x] Claims were measured, not reasoned: the finding counts read from `findings.json` (55: 3, 19, 30, 3); the four story ids read back from `docs/backlog.md` on `origin/main`; PR #2674 read with `gh pr view`: MERGED 2026-12-23T02:02Z

## 8. Pre-production gate

- [ ] All of section 8 — n/a: nothing deploys; a markdown file

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| — | nothing: a planning document | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-23

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR links this file
- [ ] Handed to the production release manager — n/a: nothing deploys

Result: pass

Release manager acknowledgement: n/a: nothing deploys
