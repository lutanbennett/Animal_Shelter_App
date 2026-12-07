# Test plan: group the Settings tiles

## Header

| | |
|---|---|
| Feature | Settings tiles grouped under four headings |
| Backlog item | `docs/backlog.md` → `#adnav` |
| Branch / worktree | `claude/admin-nav-groups` @ `C:\Development\Animal_Shelter_admin-nav-groups` |
| Dev server | `http://localhost:3010` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-07 |
| Carries a migration? | no |
| Tested at SHA | 1072aac79 |

## 1. Scope and risk

- [x] The Settings page draws its tiles under four headings, as `#adnav` asks
- [x] Touched: `src/components/SectionTiles.tsx` (shared by Settings, Management, Operations), `src/app/admin/page.tsx`, the two dictionaries, `releases.ts`
- [x] No card changes behaviour; the tile filter is unchanged. Admin sees all 17; signed out is unaffected
- [x] Out of scope: moving any page or URL, new cards, the card catalogue

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` merged `origin/main`; one conflict in `releases.ts`, both lines kept
- [x] `node scripts/gates.mjs`

```
=== gates: typecheck exited 0 after 107s
=== gates: lint exited 0 after 182s
=== gates: test exited 0 after 51s
=== gates: build exited 0 after 142s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path: all 17 tiles appear under their headings (headless Chrome, `driven-session.mjs`)
- [ ] Data persists — n/a: the page saves nothing
- [ ] Create / edit / delete — n/a: navigation only
- [x] Empty state: a group with no tiles has no heading (the one-card logins below)
- [ ] Invalid input — n/a: no input
- [x] Boundary: a login holding one card gets one group with one tile

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | 17 tiles, four groups | all | pass |
| exactly `edit_reference_types` | immunization types, procedure types, blood test types, medications, units | one group: Medical reference data | pass |
| exactly `diet_settings` | diets | one group: Medical reference data | pass |
| exactly `sign_in_settings` | sign-in buttons | one group: System | pass |
| signed out | nothing | unchanged | not re-run: page guard untouched |

- [x] Every card login above tested; signed out relies on the unchanged `requireAnyPageIn`
- [x] The one-card logins opening `/management` and `/operations` landed on `/no-access`

## 5. Cross-cutting

- [ ] Nav entry — n/a: `NavLinks.tsx` unchanged
- [ ] Manual — n/a: the manual does not describe the order of the Settings tiles
- [x] Headings come from the English and Thai dictionaries; both read back on screen
- [x] 375px: no horizontal overflow in either language
- [x] Console clean on `/admin`
- [x] No 4xx/5xx on `/admin`

## 6. Regression

- [x] `/management` (29 tiles) and `/operations` (12 tiles) loaded with no headings; `check-section-hubs.mjs` passes
- [x] The shared component was checked by loading those two pages
- [x] Gates ran after the merge from `main`

## 7. Documentation

- [x] `#adnav` ticked on this branch
- [x] `docs/decisions/2026-12-07-admin-nav-groups.md`
- [x] `README.md` still accurate: it does not describe this layout
- [x] **Release notes.** One card-tagged line in `unreleased`
- [x] Commit messages say why
- [x] Claims here were read from the runs, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: no dates
- [ ] Boundary or banding assertions — n/a: no thresholds
- [ ] Evidence is unedited — n/a: nothing pasted beyond the gate lines above
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] Production project ref read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration ordering, dry run, backup and apply plan — n/a: no migration
- [ ] Rollback — deferred: release manager (code only, nothing to undo in the database)

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Whether the grouping suits you, and the Thai headings read well | Settings |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-07

### Manual verification

- [ ] The manual list is checked by a person — pending: Lutan to look at the grouping

Manual verification by: pending: the grouping and Thai headings

### Result

- [x] No open defects
- [ ] Checklist pasted into the PR — n/a: the PR body links this file
- [ ] Handed to the production release manager — pending: at release

Result: pass
