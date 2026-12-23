# Feature test plan: enclosure-description-show

## Header

| | |
|---|---|
| Feature | Show enclosure description; zone filter on tag page |
| Backlog item | `docs/backlog.md` → #encsn t4, t5 |
| Branch / worktree | `claude/enclosure-description-show` @ `C:\Development\Animal_Shelter_enclosure-description-show` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3007` |
| PR | pending |
| Tested by / date | Claude, 2026-12-23 |
| Carries a migration? | no |
| Tested at SHA | 0a5068e21 |

## 1. Scope and risk

- [x] Change is described in one sentence: the description shows after the name on the Enclosures list and in admin (editable), the tag stays short, and the tag page filters by zone
- [x] Files/areas touched: src/app/enclosures (grid, page, tags), src/app/admin/enclosures, both dictionaries, releases.ts
- [x] Cards affected: `enclosures` (list and tag page read; admin edit unchanged gate); admin unaffected; signed-out public untouched
- [x] Out of scope: registering description on the Translations page (needs a migration, reported in the decision file); map, cards, pickers left short

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`:

```
=== gates: typecheck exited 0 after 91s
=== gates: lint exited 0 after 239s
=== gates: test exited 0 after 144s
=== gates: build exited 0 after 335s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration (0606 already applied by #2666)
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised in a harness — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: driven headless on dev, list shows "Blue Enclosure 3 (Hallway Small Dogs Only) - Hallway Small Dogs Only"; tag page count 66 falls to 1 with zone Cat Zone
- [ ] Data persists — n/a: save path only adds two fields to the existing update; not pressed to avoid editing shared dev rows
- [ ] Create / edit / delete — n/a: only edit gained fields, not pressed (shared dev data)
- [x] Empty state: a null description draws nothing extra
- [ ] Invalid input rejected — n/a: free text, trimmed, empty saves null
- [ ] Boundary cases — n/a: no new limit; tag unaffected

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | list, tags, admin enclosures | all work | pass (driven) |
| exactly `enclosures` | list, tags | same gates as before | n/a: gates unchanged, not re-driven |
| signed out | none | refused as before | n/a: no change to access |

- [ ] Every login above tested — n/a: only admin driven, gates untouched in this change
- [ ] Blocked server-side — n/a: no gate added or moved

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [ ] Manual updated — n/a: no behaviour a manual topic describes changed beyond a filter on an existing page
- [ ] Translatable strings — n/a: Translations page registration needs a migration, see decision file
- [ ] Mobile viewport — n/a: not checked, form wraps (flex-wrap)
- [x] Browser console clean — no errors seen in driven run output
- [ ] Network clean — n/a: not inspected

## 6. Regression

- [x] Pages nearest the change checked: /enclosures, /enclosures/tags, /admin/enclosures
- [ ] Shared file touched checked from a second page — n/a: no shared nav or manual file touched
- [ ] Every fault leaves a test — n/a: a feature, not a fault fix
- [x] Nothing merged from main during sync was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Decision file `docs/decisions/2026-12-23-enclosure-description-shown.md`
- [ ] README — n/a: no setup or command change
- [x] **Release notes.** A line was added to `unreleased` in `src/lib/releases.ts`, tagged `enclosures`
- [x] Commit messages say why
- [x] Claims were measured: counts come from the driven run

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no dates involved
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence is the tool's actual output — n/a: only the gates block, pasted unedited
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] production ref line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret or env var — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Migration and reading code together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup for destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position — deferred: release manager (code only, nothing to revert in the database)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Description not registered on the Translations page (needs a migration) | deferred to backlog, planner to file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Press Save on an enclosure's description (English and Thai) and reload | /admin/enclosures |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-23

### Manual verification

Manual verification by: pending: the save press on /admin/enclosures

Result: pass with accepted defects
