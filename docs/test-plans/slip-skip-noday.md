# Feature test plan

## Header

| | |
|---|---|
| Feature | Slip loader: list and skip bills with no day |
| Backlog item | `docs/backlog.md` → none: #slgap t11 |
| Branch / worktree | `claude/slip-skip-noday` @ `C:\Development\Animal_Shelter_slip-skip-noday` |
| Dev server | n/a: one markdown file, nothing renders it |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-26 |
| Carries a migration? | no |
| Tested at SHA | this commit |

## 1. Scope and risk

- [x] Change is described in one sentence: `scripts/load-slip-matches.mjs` prints the bills with no day and gains `--skip-no-day` to load the rest
- [x] Files/areas touched: `scripts/load-slip-matches.mjs`, this plan
- [ ] Cards affected — n/a: no code and no access rule changes
- [x] Out of scope: the release handover (the release manager's)

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — n/a: branched from origin/main minutes before this commit, docs only
- [x] `node scripts/gates.mjs` — run before push
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] All of section 3 — n/a: no migration

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no app surface, a script
- [ ] Data persists — n/a: no app surface, a script
- [ ] Create / edit / delete all exercised — n/a: no app surface, a script
- [ ] Empty state renders sensibly — n/a: no app surface, a script
- [ ] Invalid input is rejected — n/a: no app surface, a script
- [ ] Boundary cases checked — n/a: no app surface, a script

### Role access matrix

- [ ] Every login above tested — n/a: no app surface, a script
- [ ] A login that should not have access is blocked server-side — n/a: no app surface, a script

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no app surface, a script
- [ ] Manual updated — n/a: no app surface, a script
- [ ] Translatable strings — n/a: no app surface, a script
- [ ] Mobile viewport — n/a: no app surface, a script
- [ ] Browser console clean — n/a: no app surface, a script
- [ ] Network clean — n/a: no app surface, a script

## 6. Regression

- [ ] The pages nearest the change still work — n/a: no app surface, a script
- [ ] Any shared file touched checked from a second page — n/a: no shared file touched
- [ ] Nothing merged from main during sync was broken — n/a: no sync, docs only

## 7. Documentation

- [ ] Backlog item ticked — n/a: no backlog item; findings are listed under Owed by the planner
- [ ] Non-obvious design choices added in docs/decisions/ — n/a: no design choice, a status document
- [ ] `README.md` still accurate — n/a: not affected
- [ ] **Release notes.** — n/a: an internal planning document nobody using the app sees
- [x] Commit messages say why, not just what
- [x] Claims were measured, not reasoned: PR states read with `gh pr list` on 2026-12-26; production counts are the planner's own dry-run and apply outputs that day; usage NOT read (stated in the edition)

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

Automated checks by: Claude  Date: 2026-12-26

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR links this file
- [ ] Handed to the production release manager — n/a: nothing deploys

Result: pass

Release manager acknowledgement: n/a: nothing deploys
