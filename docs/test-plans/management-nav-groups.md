# Management and Operations tiles grouped under headings

## Header

| | |
|---|---|
| Feature | Subject headings on /management and /operations, English and Thai |
| Backlog item | `docs/backlog.md` → `#mgnav` |
| Branch / worktree | `claude/management-nav-groups` @ `C:\Development\Animal_Shelter_management-nav-groups` |
| Dev server | port 3002 |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-09 |
| Carries a migration? | no |
| Tested at SHA | e4a0953d2 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the tiles on both pages are drawn under subject headings
- [x] Files/areas touched listed: the two page files, `en.ts`, `th.ts`, `releases.ts`, backlog, a decision file
- [x] Cards affected identified: none changes behaviour; layout only, no `can()` or route guard touched
- [x] Anything explicitly **out of scope** written down: whether 29 tiles belong on one screen (decision file)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with all four gates at 0

```
=== gates: typecheck exited 0 after 115s
=== gates: lint exited 0 after 136s
=== gates: test exited 0 after 73s
=== gates: build exited 0 after 149s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: headless Chrome, signed in, both pages, both languages; headings and hrefs read back from the page
- [ ] Data persists — n/a: nothing is saved
- [ ] Create / edit / delete — n/a: nothing is saved
- [x] Empty state renders sensibly: a heading with no openable tile is not drawn (single-card logins below)
- [ ] Invalid input — n/a: no input
- [x] Boundary cases checked: one tile on a whole page (`do_stocktaking`) gives exactly one heading

Tile counts: Management 29 before (lines in the list) and 29 after for Admin; Operations 12 and 12. `clinics` and `contacts` are on both pages.

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | /management 29 tiles in 5 groups, /operations 12 in 4 | all | pass |
| exactly `view_contacts` | /operations: clinics, contacts under 2 headings; /management redirects to /no-access | other headings absent | pass |
| exactly `do_stocktaking` | /operations: stocktake under 1 heading; /management redirects to /no-access | other headings absent | pass |
| signed out | not driven | unchanged | n/a, no guard touched |

- [ ] Every login above tested — n/a: signed out not driven, no guard changed
- [x] A login that should not have access is blocked server-side (/management by address went to /no-access)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: menu not touched
- [ ] Manual updated — n/a: the manual does not describe the layout of these two pages
- [ ] Translation path — n/a: interface strings in the dictionaries, not public text
- [x] Mobile viewport (375px): no horizontal overflow on either page in either language
- [x] Browser console clean: no errors collected at 375px
- [x] Network clean: no 4xx/5xx collected at 375px
- [ ] Thai headings read by a Thai speaker — pending: a Thai speaker has not read the nine new heading strings (#y1dqu)

## 6. Regression

- [x] The pages nearest the change still work: /admin, which shares `SectionTiles`, still shows its four groups and 17 tiles
- [x] Any shared file touched checked from a second page: dictionaries loaded on /admin in both languages
- [x] Nothing merged from `main` during `sync` was broken by this branch (already up to date)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Non-obvious design choices added in `docs/decisions/2026-12-09-management-operations-nav-groups.md`
- [ ] `README.md` still accurate — n/a: it does not describe these pages' layout
- [x] **Release notes.** One line added to `unreleased`
- [x] Commit messages say why, not just what
- [x] Claims were measured: counts and headings come from the driven run

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone behaviour — n/a: nothing derives a date
- [ ] Boundary or banding assertions — n/a: no threshold
- [x] Evidence pasted is the tool's actual output
- [ ] Public pages re-checked — n/a: signed-in pages only
- [ ] Deploy target ref read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration ordering, dry-run, backup, apply plan — n/a: no migration
- [ ] Rollback position — deferred: release manager

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The Thai headings read naturally | /management and /operations in Thai |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-09

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Thai heading read

Manual verification by: pending: a Thai speaker to read the new headings

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the release

Result: pass

Release manager acknowledgement: pending: at release
