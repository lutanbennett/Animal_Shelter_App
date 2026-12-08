# Feature test plan

## Header

| | |
|---|---|
| Feature | Files page: say what is not listed; label adoption-update photos |
| Backlog item | `docs/backlog.md` → `#d2cua`, `#catdt` |
| Branch / worktree | `claude/files-page-kinds` |
| Dev server | port 3009 |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-08 |
| Carries a migration? | no |
| Tested at SHA | 2b6f1622d |

## 1. Scope and risk

- [x] The page says which files it does not list and where they are, and shows "Adoption update" where it showed a date
- [x] Touched: `src/app/management/files/page.tsx`, `en.ts`, `th.ts`, `manual/en.ts`, `releases.ts`, docs
- [x] Cards affected: `browse_files` (the page's card); no access changes
- [x] Out of scope: any view change, `#fbrow` stage 3, speed at a real row count

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — already up to date with `origin/main`
- [x] `node scripts/gates.mjs`, all zero:

```
=== gates: typecheck exited 0 after 109s
=== gates: lint exited 0 after 285s
=== gates: test exited 0 after 130s
=== gates: build exited 0 after 440s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Driven in headless Chrome: panel opens and lists six lines; all files shows 21, nine labelled Adoption update, no raw date
- [ ] Data persists — n/a: the page writes nothing
- [ ] Create / edit / delete — n/a: the page is read only
- [x] Empty state: with only `browse_files` nothing is listed and the panel is open
- [x] A date typed as the category in the address is ignored, not matched
- [x] Boundaries: Shelter gives 12, Adoption 0, a name with no match 0 with the panel open

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | everything | unchanged | not driven; no access code changed |
| exactly `browse_files` | the page | no rows, panel open | as expected |
| `browse_files` + `view_residents` | the page | resident files | 21 listed |
| signed out | nothing | unchanged | not driven; guard line unchanged |

- [ ] Every login above tested — n/a: admin and signed out not driven because the page's guard and the view are unchanged
- [ ] Blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: unchanged
- [x] Manual updated in `src/lib/manual/en.ts`
- [ ] Translation path — n/a: fixed interface strings, added to both dictionaries; Thai wording not reviewed by a Thai reader
- [x] 375px: no horizontal overflow with the panel open
- [x] Console: the only errors are 502s on two dev fixture photo ids that have no picture behind them
- [x] Network: no 4xx/5xx other than those fixture photos

## 6. Regression

- [x] Folder root, flat list and each filter loaded
- [ ] Shared files from a second page — n/a: only additions to dictionaries, manual and release list; the build type-checks them
- [x] Nothing came in from `main` on sync

## 7. Documentation

- [x] Backlog items ticked
- [x] Decision file `docs/decisions/2026-12-08-files-page-kinds.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line added, tagged `browse_files`
- [x] Commit messages say why
- [x] Claims were measured: dev row counts and the driven run

## 8. Pre-production gate

- [ ] Tested SHA is tip of main — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: nothing derives today
- [ ] Boundary or banding — n/a: no threshold changed
- [x] Evidence pasted is the tool's own output
- [ ] Public pages — n/a: no public page changed
- [ ] Production ref read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration and reader in one PR — n/a: no migration
- [ ] Production dry run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [x] Rollback: redeploy the previous commit; nothing in the database changes

## Defects found

None.

## Left for manual verification

None.

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-08

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: nothing left for a person to look at

### Result

- [x] No open defects
- [x] Checklist is on the PR branch
- [ ] Handed to the production release manager — pending: release time

Result: pass

Release manager acknowledgement: pending: release time
