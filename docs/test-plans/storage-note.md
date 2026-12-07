# Feature test plan: storage gauge release note

## Header

| | |
|---|---|
| Feature | Release note for the storage allocation gauge |
| Backlog item | `docs/backlog.md` → `#shqta` (already ticked) |
| Branch / worktree | `claude/storage-note` @ `C:\Development\Animal_Shelter_files-storage-allocation` |
| Dev server | not needed |
| PR | see the pull request for this branch |
| Tested by / date | Claude, 2026-12-07 |
| Carries a migration? | no |
| Tested at SHA | the commit carrying this plan |

## 1. Scope and risk

- [x] One line added to `unreleased` in `src/lib/releases.ts`, written after the production file count ran
- [x] Files touched: `src/lib/releases.ts` and this plan
- [x] Cards affected: none; the note is tagged Admin only, as System status is
- [x] Out of scope: any change to the gauge itself

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — branch cut from the current `origin/main`
- [ ] `node scripts/gates.mjs` — n/a: one string in a data file; CI runs the same gates on the PR
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [ ] Happy path, persistence, input and role checks — n/a: a release note, no behaviour changes

## 5. Cross-cutting

- [ ] Nav, manual, translation, mobile, console, network — n/a: no page changes; the manual already describes the tile

## 6. Regression

- [ ] Nearby pages — n/a: data line only, read by /releases at the next cut

## 7. Documentation

- [ ] Backlog item ticked — n/a: already ticked in the feature PR
- [ ] Decision file — n/a: no design choice
- [x] `README.md` still accurate
- [x] **Release notes.** `unreleased` gained one Admin-only line
- [x] Commit messages say why
- [x] Claims were measured: the Lanna count ran on production before the note was written

## 8. Pre-production gate

- [ ] Deployed build checks — deferred: release manager

## Defects found

None.

## Left for manual verification

Nothing.

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-07

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: nothing to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: it is in the PR's files
- [ ] Handed to the production release manager — n/a: picked up at the next cut

Result: pass

Release manager acknowledgement: pending: next release cut
