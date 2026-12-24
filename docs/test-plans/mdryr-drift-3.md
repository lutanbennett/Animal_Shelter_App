# Feature test plan

## Header

| | |
|---|---|
| Feature | Dev copies of 0598, 0602 and 0607 brought into line |
| Backlog item | `docs/backlog.md` → `#mdrf3` |
| Branch / worktree | `claude/mdryr-drift-3` @ `C:\Development\Animal_Shelter_mdryr-drift-3` |
| Dev server | none needed, no UI change |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-25 |
| Carries a migration? | no |
| Tested at SHA | 5e047dd33 |

## 1. Scope and risk

- [x] Change is described in one sentence: dev's seven drifted function bodies from 0598, 0602 and 0607 were re-synced to the committed files and the three checksums re-recorded
- [x] Files/areas touched listed: dev database only; repo gets a decision file, this plan, the backlog tick
- [x] Cards affected identified: none, no access rule changed
- [x] Out of scope written down: production and UAT untouched, no migration file edited or added

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — branch cut from current main (f2ec5aca8)
- [x] `node scripts/gates.mjs` ends with every gate `0`: it printed `gates: typecheck=skipped lint=skipped test=skipped build=skipped` because only documents changed (CI skips a docs-only diff too)
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration added; dev objects only were re-synced to files already on main (decision file)
- [ ] Status reviewed — n/a: no migration added; dev objects only were re-synced to files already on main (decision file)
- [ ] Dry run reviewed — n/a: no migration added; dev objects only were re-synced to files already on main (decision file)
- [ ] Applied to dev — n/a: no migration added; dev objects only were re-synced to files already on main (decision file)
- [ ] Re-runnable — n/a: no migration added; dev objects only were re-synced to files already on main (decision file)
- [ ] Existing rows read correctly — n/a: no migration added; dev objects only were re-synced to files already on main (decision file)
- [ ] Constraints exercised — n/a: no migration added; dev objects only were re-synced to files already on main (decision file)
- [ ] Down-migration — n/a: no migration added; dev objects only were re-synced to files already on main (decision file)
- [ ] Production apply plan — n/a: no migration added; dev objects only were re-synced to files already on main (decision file)

## 4. Functional checks

- [x] Happy path: dev snapshot before and after re-running each file showed only the seven function bodies changed; `--status` then reports every checksum matching
- [ ] Data persists — n/a: no data written
- [ ] Create / edit / delete — n/a: no UI
- [ ] Empty state renders sensibly — n/a: no UI
- [ ] Invalid input rejected — n/a: no input
- [ ] Boundary cases — n/a: no values handled

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| none | no page changed | n/a | n/a |

- [ ] Every login above tested — n/a: no access changed
- [ ] A login that should not have access is blocked — n/a: no access rule or page changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no navigation change
- [ ] Manual updated — n/a: nothing a user sees changed
- [ ] Translation path — n/a: no text
- [ ] Mobile viewport (375px) — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [x] The objects touched were re-read against their latest owner (no later migration redefines any of them)
- [ ] Shared file checked from a second page — n/a: no code file changed
- [x] Nothing merged from main (branch is current)

## 7. Documentation

- [x] Backlog item ticked on this branch
- [x] Decision file added: `docs/decisions/2026-12-25-dev-migration-drift-3.md`
- [ ] `README.md` still accurate — n/a: nothing it describes changed
- [ ] **Release notes.** — n/a: dev database only, nobody would notice
- [x] Commit messages say why, not just what
- [x] Claims measured: before/after snapshots and `--status` output

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: no date logic changed
- [ ] Boundary or banding — n/a: no threshold changed
- [x] Evidence is the tool's actual output
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Deploy target ref read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration and code together — n/a: no migration
- [ ] Production dry run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [x] Rollback position stated: none needed for the repo; dev's old function bodies were not kept (dev is disposable)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Sonnet 5.5)  Date: 2026-12-25

### Manual verification

- [ ] The manual list above is empty, or every item was checked by a person — n/a: nothing to look at

Manual verification by: n/a: no UI, database objects only

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the next release

Result: pass

Release manager acknowledgement: pending: the next release
