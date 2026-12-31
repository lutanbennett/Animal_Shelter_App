# Feature test plan

## Header

| | |
|---|---|
| Feature | The share explorer views card opens the Report explorer |
| Backlog item | `docs/backlog.md` → #xpshr (t1) |
| Branch / worktree | `claude/xpshr-route` @ `C:\Development\Animal_Shelter_xpshr-route` |
| Dev server | port 3008 |
| PR | opened from this commit |
| Tested by / date | Claude, 2026-12-31 |
| Carries a migration? | no |
| Tested at SHA | 536449294 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a login holding only the share card now opens the explorer and can rename or delete shared views
- [x] Files/areas touched listed: `permissions/routes.ts`, `management/explorer/page.tsx`, `manual/en.ts`, `releases.ts`, a new test
- [x] Cards affected identified: `share_explorer_views` only; Admin and the signed-out public are unaffected
- [x] Anything explicitly **out of scope** written down: the view name stays a link for this login though opening it only says which card is needed (decision file)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape below, every gate `0`

```
=== gates: typecheck exited 0 after 189s
=== gates: lint exited 0 after 285s
=== gates: test exited 0 after 164s
=== gates: build exited 0 after 222s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: home tile, explorer, rename, delete, as a share-only login in headless Chrome on dev
- [x] Data persists — the new name and the deletion were both read back after a reload
- [x] Create / edit / delete all exercised: create by a second login also holding `view_expenses`, rename and delete by the share-only one
- [ ] Empty state renders sensibly — n/a: the list's own "none" sentence is unchanged and dev held shared views
- [ ] Invalid input is rejected — n/a: no input or validation changed
- [ ] Boundary cases — n/a: no value handling changed

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | explorer | unchanged | not driven; Admin holds every subject so the changed branch is never drawn |
| exactly `share_explorer_views` | explorer, shared views | opens, no figures, Rename and Delete | pass (before: refused) |
| `share_explorer_views` + `view_expenses` | explorer with figures | unchanged, can save a shared view | pass |
| signed out | nothing | unchanged | not driven; no change to the guard |

- [x] Every login above tested, except the two marked not driven, with the reason in the row
- [ ] A login that should not have access is blocked server-side — n/a: the change only admits one card; the guard and the policies are untouched

## 5. Cross-cutting

- [x] Nav entry correct: `check-menu-coverage.mjs --card=share_explorer_views` went from 0 openable pages to 2, the explorer reached by a home tile
- [x] Manual updated (`src/lib/manual/en.ts`), one sentence on the Saved views topic
- [ ] Translatable strings — n/a: no new app string
- [ ] Mobile viewport (375px) — n/a: the saved views component is unchanged and already wraps; only where it is drawn changed
- [ ] Browser console clean — n/a: not captured in the driven run
- [ ] Network clean — n/a: not captured in the driven run

## 6. Regression

- [x] The pages nearest the change still work: the explorer with a subject card (figures, save form, list)
- [x] Any shared file touched checked from a second page: `routes.ts` via the menu coverage check across every card
- [x] **Every fault leaves a test.** `src/lib/permissions/explorer-share-route.test.mjs`: fails against `main`'s `routes.ts`, passes with the fix
- [x] Nothing merged from `main` during `sync` was broken by this branch (gates ran after the sync)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Non-obvious design choices added in `docs/decisions/2026-12-31-share-card-opens-explorer.md`
- [ ] `README.md` still accurate — n/a: it does not describe the explorer's cards
- [x] **Release notes.** A card-tagged line added to `unreleased` for `share_explorer_views`
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decisions were measured**: refusal, rename and delete were all driven

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no dates involved
- [ ] Boundary or banding assertions — n/a: no threshold changed
- [ ] Evidence is unedited output — n/a: no deploy evidence here
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Production Supabase ref line — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration and code in one PR — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup for destructive migration — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position: redeploy the previous SHA; nothing in the database changes — deferred: release manager

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | medium | With the route opened, a share-only login saw no saved views, so the card still did nothing | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, or marked with why not
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-31

### Manual verification

- [ ] The manual list above is empty — n/a: nothing left for a person to look at

Manual verification by: n/a: nothing to look at beyond the driven run

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: merged PRs are picked up at the next release

Result: pass
