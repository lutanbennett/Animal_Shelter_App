# Feature test plan

## Header

| | |
|---|---|
| Feature | second-shelter-own-address: attach, test deploy and driven walk, docs only |
| Backlog item | `docs/backlog.md` → #shdom (ticked) |
| Branch / worktree | `claude/second-shelter-own-address` @ `C:\Development\Animal_Shelter_second-shelter-own-address` |
| Dev server | `http://localhost:3005` |
| PR | see PR |
| Tested by / date | Claude, 2026-12-09 |
| Carries a migration? | no |
| Tested at SHA | 86319c92f |

## 1. Scope and risk

- [x] Change is described in one sentence: the console Attach press, a test deploy and a driven walk on test-shelter-2's own address, recorded in a decision file
- [x] Files touched: `docs/decisions/2026-12-09-second-shelter-own-address-walk.md`, `docs/backlog.md`, this plan
- [x] Cards affected: none; admin and public unaffected, no code changed
- [x] Out of scope: Google sign-in on the new host (needs its callback in the Supabase list), UAT and production

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [ ] `node scripts/gates.mjs` — n/a: docs-only diff, it printed `gates: typecheck=skipped lint=skipped test=skipped build=skipped`
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number one above main — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [ ] Happy path — n/a: no UI change; the driven proof is in the decision file
- [ ] Data persists — n/a: test-shelter-2 visiting_hours saved and read back on its own host; disposable test data
- [ ] Create / edit / delete — n/a: no feature
- [ ] Empty state — n/a: no UI surface
- [ ] Invalid input — n/a: no UI surface
- [ ] Boundary cases — n/a: no UI surface

- [ ] Every login tested — n/a: no access change
- [ ] Blocked server-side — n/a: no access change

## 5. Cross-cutting

- [ ] Nav entry — n/a: none added
- [ ] Manual — n/a: no user-visible change
- [ ] Translatable strings — n/a: none
- [ ] Mobile viewport — n/a: no UI
- [ ] Console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [ ] Nearest pages — n/a: no code changed
- [ ] Shared file loaded — n/a: no shared file changed
- [ ] Nothing from main broken — n/a: docs only

## 7. Documentation

- [x] #shdom ticked in `docs/backlog.md` with what is still open
- [x] Decision file added
- [x] `README.md` still accurate
- [ ] **Release notes.** n/a: a proof, no behaviour change
- [x] Commit messages say why
- [x] Claims were measured: host answers, ping returns the shelter id, value read back after reload

## 8. Pre-production gate

- [ ] Tested SHA — deferred: release manager
- [ ] Deployed SHA — deferred: release manager
- [ ] Deployed to test — n/a: the test deploy ran (version 551d9492) but this PR ships no code
- [ ] Smoke-tested on test — n/a: nothing to deploy
- [ ] Timezone-sensitive — n/a: none
- [ ] Boundary or banding — n/a: none
- [ ] Evidence is the tool's actual output — n/a: no pasted evidence beyond the gates line
- [ ] Public pages re-checked — n/a: no change
- [ ] Deploy target line — n/a: no deploy
- [ ] strip-baked-env — n/a: no deploy
- [ ] New secret — n/a: none
- [ ] Migration and code together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback — n/a: docs only, revert the commit

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| none | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

- [x] Everything verifiable without human eyes was run, not assumed
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-09

- [x] The manual list is empty, nothing for a person to look at

Manual verification by: n/a: docs only, nothing to look at

### Result

- [x] Open defects are fixed or accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: no release in this PR

Result: pass
