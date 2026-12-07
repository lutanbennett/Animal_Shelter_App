# Feature test plan

## Header

| | |
|---|---|
| Feature | Measure the Lannacare names and propose one rename order |
| Backlog item | `docs/backlog.md` → `#rnmcp` |
| Branch / worktree | `claude/platform-rename-order` @ `C:\Development\Animal_Shelter_platform-rename-order` |
| Dev server | not started: documents only |
| PR | #2150 |
| Tested by / date | Claude, 2026-12-07 |
| Carries a migration? | no |
| Tested at SHA | the branch head |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: it measures where the old names are read and proposes one order, renaming nothing
- [x] Files/areas touched listed (documents only: `docs/platform-rename-order.md`, one decision file, `docs/backlog.md`, this plan)
- [ ] Cards affected identified — n/a: no code changes
- [x] Anything explicitly **out of scope** written down: every rename, and the throwaway-Worker trial

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [ ] `node scripts/gates.mjs` — n/a: run; all four gates skipped because only documents changed (`gates: typecheck=skipped lint=skipped test=skipped build=skipped`)
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [ ] Happy path, persistence, create/edit/delete, empty state, invalid input, boundaries — n/a: no code or UI
- [ ] Every login above tested — n/a: no page or action changed
- [ ] A login that should not have access is blocked server-side — n/a: no page or action changed

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile, console, network — n/a: no UI surface

## 6. Regression

- [ ] Nearby pages and shared files — n/a: documents only
- [ ] Nothing merged from `main` during `sync` was broken by this branch — n/a: nothing was merged in

## 7. Documentation

- [ ] Backlog item ticked — n/a: not closed; the item is reworded to say the order awaits approval
- [x] Non-obvious design choices added as a new file in `docs/decisions/`
- [ ] `README.md` still accurate — n/a: nothing it describes changed
- [ ] **Release notes.** — n/a: a measurement and a proposed order; nothing ships
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decision files were measured, not reasoned**; what was not measured is marked "not established"

## 8. Pre-production gate

- [ ] Tested build, deployed checks, deploy safety, migration ordering, rollback — n/a: documents only, nothing is deployed

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none | |

## Left for manual verification

None. The order itself is Lutan's to approve; that is a decision, not a check.

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-07

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: documents only, nothing to look at on a screen

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is committed in the PR itself
- [ ] Handed to the production release manager — n/a: nothing ships

Result: pass

Release manager acknowledgement: n/a: nothing ships
