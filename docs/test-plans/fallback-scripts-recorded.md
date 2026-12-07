# Feature test plan

## Header

| | |
|---|---|
| Feature | Record the fallback scripts, and why the reuse wipe stays one |
| Backlog item | `docs/backlog.md` → `#noscr` (progress note; not ticked) |
| Branch / worktree | `claude/fallback-scripts-recorded` @ `C:\Development\Animal_Shelter_fallback-scripts-recorded` |
| Dev server | not started |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-07 |
| Carries a migration? | no |
| Tested at SHA | the branch head at PR time |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches the brief: runbook, three script headers, one decision file
- [x] Files touched: `docs/shelter-onboarding-runbook.md`, three `scripts/*.mjs` (comments only), one decision file, `docs/backlog.md`
- [ ] Cards affected — n/a: no code path changes
- [x] Out of scope: the shelter export (PR #2151); ticking `#noscr`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — one conflict in `#noscr`'s line, resolved by keeping main's text and adding this branch's note
- [x] `node scripts/gates.mjs` exit codes are all 0 for the gates that ran

```
=== gates: typecheck SKIPPED — no changed path is TypeScript (--all forces it)
=== gates: lint exited 0 after 193s
=== gates: test exited 0 after 105s
=== gates: build SKIPPED — no changed path is read by next build (only documents, CI config or top-level scripts changed) (--all forces it)
gates: typecheck=skipped lint=0 test=0 build=skipped
```

- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Runbook Steps 3 to 5 read start to finish: a reader is told point 1 of Step 3 is enough, presses Connect, and is told to skip the fallback
- [x] `node --check` passes on the three edited scripts
- [ ] Data, create/edit/delete, empty state, input, boundaries — n/a: documentation and comments only
- [ ] Role access matrix — n/a: no UI surface and no access change

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile, console, network — n/a: documentation only, no UI surface

## 6. Regression

- [ ] Nearby pages — n/a: no page changes
- [ ] Shared files from a second page — n/a: no shared code touched
- [x] Nothing merged from `main` was broken: backlog checks pass after the merge

## 7. Documentation

- [x] `#noscr` has a progress note and is deliberately not ticked
- [x] Decision file `docs/decisions/2026-12-07-reuse-wipe-stays-a-script.md`
- [x] `README.md` still accurate: nothing it describes changed
- [ ] **Release notes.** — n/a: nobody using the app would notice; a runbook and comments
- [x] Commit messages say why
- [x] Claims were read from the code, the decision files and the backlog, not assumed

## 8. Pre-production gate

- [ ] Tested build, deployed build, deploy safety, migration ordering, rollback — n/a: nothing here is deployed

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | Runbook intro and "A shelter leaving" still said Drive/calendar were scripts and no shelter could be removed | fixed |

## Left for manual verification

None.

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-07

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: documentation only, nothing to look at on a screen

### Result

- [x] Open defects are fixed
- [ ] Checklist pasted into the PR — n/a: the file is in the PR's diff
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass

Release manager acknowledgement: n/a: nothing to deploy
