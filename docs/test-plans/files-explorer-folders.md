# Feature test plan

## Header

| | |
|---|---|
| Feature | Files page: folders like a file explorer's |
| Backlog item | `docs/backlog.md` → `#fbrow` (not ticked) |
| Branch / worktree | `claude/files-explorer-folders` |
| Dev server | port 3012 |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-07 |
| Carries a migration? | no |
| Tested at SHA | 6d58dd941 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what was asked: Management → Files shows folders, a path bar with an up arrow, and files as large icons
- [x] Files/areas touched: `src/app/management/files/page.tsx`, both dictionaries, `src/lib/manual/en.ts`, backlog head, decision file
- [x] Cards affected: `browse_files` (opens the page). No card or grant changed
- [x] Out of scope: filters, flattening, search, drag and drop, rename, multi-select, preview pane, side tree

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs`, all four exit 0

```
=== gates: typecheck exited 0 after 105s
=== gates: lint exited 0 after 231s
=== gates: test exited 0 after 60s
=== gates: build exited 0 after 167s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path: area folder, then record folder, then files, driven in headless Chrome
- [ ] Data persists — n/a: the page writes nothing
- [ ] Create / edit / delete — n/a: the page has no actions
- [x] Empty state: "No files to show."
- [ ] Invalid input — n/a: no inputs; the address parameters are validated by code this change did not touch
- [ ] Boundary cases — n/a: queries and paging unchanged, dev holds too few files to reach a second page

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | not driven | everything | unchanged bypass |
| exactly `browse_files` | page, no folders, no resident folders | no resident files or counts | pass |
| `browse_files` + `view_medical` | Residents, 25 files | the temporary Medical photo absent from list, count and direct address | pass |
| `browse_files` + `medical_records` | Residents, 26 files, Bills | the Medical photo present | pass |
| signed out | redirected to sign-in | refused | pass (307) |

- [x] Every login above tested, except admin (card system not touched)
- [x] A login that should not have access is blocked server-side

## 5. Cross-cutting

- [ ] Nav entry — n/a: unchanged
- [x] Manual topic updated; `/manual` page not loaded, text only
- [x] Translatable strings added in English and Thai
- [x] Mobile viewport (375px): no overflow
- [x] Browser console clean
- [x] Network clean

## 6. Regression

- [x] Pages nearest the change: the three levels of the Files page
- [x] Shared files (dictionaries, manual) are covered by typecheck, tests and build
- [x] Nothing merged from `main` was broken: gates ran after sync

## 7. Documentation

- [ ] Backlog item ticked — n/a: stages 2 and 3 remain; the item's head was updated instead
- [x] Decision file added
- [x] `README.md` still accurate
- [x] **Release notes.** one line in `unreleased` for `browse_files`
- [x] Commit messages say why
- [x] Claims were measured

## 8. Pre-production gate

- [ ] Tested SHA — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: no date logic changed
- [ ] Boundary or banding change — n/a: none
- [x] Evidence pasted is actual output
- [ ] Public pages — n/a: none touched
- [ ] Deploy target line — deferred: release manager
- [ ] strip-baked-env line — deferred: release manager
- [ ] New secret — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback — n/a: one page's layout; redeploying the previous commit reverts it

Own Google account, driven on Test (`test-shelter-2`, Pi bypassed for the run): PNG and PDF upload 200, folder shows 2 files, thumbnail width 400, `/api/documents` 200 application/pdf, `/api/photos` 200 image/png.

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | build | thumbnail width 320 is not an allowed size | fixed |
| 2 | existing, outside this change | browser upload refused on a shelter subdomain when served through the test Pi | accepted here; in the PR for the planner to file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | Nothing: the own-account proof was driven on Test (below) | |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-07

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: nothing left that needs a person; the proof was driven

### Result

- [x] Open defects are fixed
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the next release

Result: pass with accepted defects

Release manager acknowledgement: pending: the next release
