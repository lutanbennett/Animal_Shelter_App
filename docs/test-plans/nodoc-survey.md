# Feature test plan

## Header

| | |
|---|---|
| Feature | Survey of which records can be saved without their document (`#nodoc` t1, options for t2) |
| Backlog item | `docs/backlog.md` → `#nodoc` |
| Branch / worktree | `claude/nodoc-survey` @ `C:\Development\Animal_Shelter_nodoc-survey` |
| Dev server | not started: nothing to render |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-16 |
| Carries a migration? | no |
| Tested at SHA | 5b7bb4a89 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (one decision file, `docs/backlog-tasks.json`, this plan)
- [ ] Cards affected identified — n/a: no behaviour changes
- [x] Anything explicitly **out of scope** written down: nothing under `src/` or `supabase/`; t2 is Lutan's decision

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs --all` ends with four exit codes, all `0` (without `--all` it skips a documents-only diff)

  ```
  === gates: typecheck exited 0 after 87s
  === gates: lint exited 0 after 302s
  === gates: test exited 0 after 162s
  === gates: build exited 0 after 384s
  gates: typecheck=0 lint=0 test=0 build=0
  ```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [ ] Happy path works end to end — n/a: survey only
- [ ] Data persists — n/a: survey only
- [ ] Create / edit / delete all exercised — n/a: survey only
- [ ] Empty state renders sensibly — n/a: survey only
- [ ] Invalid input is rejected with a readable message — n/a: survey only
- [ ] Boundary cases checked — n/a: survey only
- [ ] Every login above tested — n/a: no access changes
- [ ] A login that should not have access is blocked server-side — n/a: no access changes

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page changed
- [ ] Manual updated — n/a: no behaviour changed
- [ ] Translatable strings go through the translation path — n/a: no strings added
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [ ] The pages nearest the change still work — n/a: documents only
- [ ] Shared files checked from a second page — n/a: no shared code touched
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: the story stays open for t2 and t3; t1 is ticked in `docs/backlog-tasks.json`
- [x] Non-obvious design choices added as a new file in `docs/decisions/`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: a decision file, nobody using the app would notice
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and the decision file were measured, not reasoned (read from the code and migrations at the lines cited; no screen was driven)

## 8. Pre-production gate

- [ ] Tested build and deployed-build checks — n/a: nothing to deploy
- [ ] Deploy safety — n/a: nothing to deploy
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback position — n/a: documents only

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

Automated checks by: Claude  Date: 2026-12-16

### Manual verification

- [ ] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: survey only, no screen changed

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: documents only, nothing to deploy

Result: pass
