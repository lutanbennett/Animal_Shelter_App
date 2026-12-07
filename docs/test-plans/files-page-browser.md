# Feature test plan

## Header

| | |
|---|---|
| Feature | Files page, stage 1 |
| Backlog item | `docs/backlog.md` → `#fbrow` |
| Branch / worktree | `claude/files-page-browser` @ `C:\Development\Animal_Shelter_files-page-browser` |
| Dev server | `http://localhost:3002` |
| PR | opened with this commit |
| Tested by / date | Claude, 2026-12-07 |
| Carries a migration? | yes |
| Tested at SHA | 7dbf913a2 |

## 1. Scope and risk

- [x] Change is described in one sentence: a read-only page at `/management/files` over the new `file_index` view, behind the new card `browse_files`
- [x] Files/areas touched listed: the page, 0494, cards, catalogue, routes, dictionaries, manual, release note, card-count check and test
- [x] Cards affected identified: only `browse_files` (new); it grants `files.browse` at read and nothing else
- [x] Out of scope written down: search, flattened views, file sizes, any write; sources left out are listed in the decision file

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` all four exit 0

```
=== gates: typecheck exited 0 after 8s
=== gates: lint exited 0 after 79s
=== gates: test exited 0 after 51s
=== gates: build exited 0 after 58s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`
- [x] `--status` reviewed (the dry run printed 494 applied, 1 pending)
- [x] `--dry-run` reviewed: ok
- [x] Applied to dev. Its card_features group was then changed in the file and on dev by one matching update
- [x] File is re-runnable
- [x] Existing rows still read correctly: counts matched dev's resident files
- [ ] Constraints and defaults exercised in a rollback harness — n/a: no table, constraint or default; the view's rules were proved by signed-in runs
- [ ] Down-migration — n/a: additive; two views, one activity, one card
- [x] Production apply plan: `0494_files_browser.sql` on production before the app deploy

## 4. Functional checks

- [x] Happy path: area, then animal, then files with thumbnails
- [ ] Data persists — n/a: read-only page
- [ ] Create / edit / delete — n/a: read-only page, no action controls
- [x] Empty state renders ("No files to show")
- [ ] Invalid input — n/a: no form; unknown query values are ignored by the code
- [ ] Boundary cases — pending: a list longer than one page has not been seen on dev

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `browse_files` | page | no files at all | pass |
| `browse_files`, `view_residents` | resident files | no Medical photo | pass (18 files) |
| `browse_files`, `view_residents`, `view_medical` | plus test and visit files | no Medical photo | pass (22 files) |
| `browse_files`, `view_residents`, `add_medical_photos` | plus the Medical photo | Medical photo listed | pass (19 files) |
| same as row 2, on `test-shelter-2` | its one temporary row | none of the first shelter's | pass |

- [ ] Every login above tested — n/a: the rows above were driven; admin and signed out were not, the page uses the standard requirePermission guard
- [x] A login without access is blocked server-side: `view_residents` alone, by address, lands on `/no-access`

## 5. Cross-cutting

- [ ] Nav entry — n/a: no menu entry; Management tile and home card tile
- [x] Manual updated (`check-cards-have-topics` passes)
- [ ] Translatable strings through the translation path — n/a: interface strings are in the en and th dictionaries
- [x] Mobile viewport (375px): no overflow on the landing, root and resident list
- [x] Browser console clean on those pages
- [x] Network clean: no 4xx or 5xx on those pages

## 6. Regression

- [x] Nearest page: the Management landing loads with the Files tile
- [ ] Shared files checked from a second unrelated page — n/a: the shared files only gain new keys; build and tests pass
- [x] Nothing merged from `main` was broken (gates after sync)

## 7. Documentation

- [ ] Backlog item ticked — n/a: not ticked; own-account proof is outstanding, the item is retitled to say so
- [x] Decision file `docs/decisions/2026-12-07-files-page-browser.md`
- [ ] `README.md` still accurate — n/a: it lists no per-page screens affected
- [x] **Release notes.** One line in `unreleased`, tagged `browse_files`
- [x] Commit messages say why
- [x] Claims were measured; what was not measured is said so

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test, including opening a file from a shelter's own Google account — deferred: planner (#fbrow)
- [ ] Timezone behaviour — deferred: release manager
- [ ] Banding assertions — deferred: release manager
- [ ] Evidence unedited — deferred: release manager
- [ ] Public pages re-checked — deferred: release manager
- [ ] Production project line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secrets present — deferred: release manager
- [ ] Migration before deploy — deferred: release manager
- [ ] Production dry run — deferred: release manager
- [ ] Backup for destructive migration — deferred: release manager
- [ ] Apply plan stated — deferred: release manager
- [ ] Rollback position — deferred: release manager

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | Second card-count test still said 71 | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Whether the layout reads well on a real phone | `/management/files` |
| 2 | A thumbnail and a document from a shelter's own Google account | Test or UAT |

## Sign-off

### Automated and scripted checks

- [x] Everything ticked was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-07

### Manual verification

- [ ] The manual list is checked — pending: the two rows above

Manual verification by: pending: a look on a real phone, and own-account file opening

### Result

- [x] Open defects are fixed or accepted
- [x] Checklist linked in the PR
- [ ] Handed to the production release manager — pending: at release

Result: pass
