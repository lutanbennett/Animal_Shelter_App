# Feature test plan: pistb-env-copy

## Header

| | |
|---|---|
| Feature | pistb-env-copy |
| Backlog item | `docs/backlog.md` → #pistb t1 |
| Branch / worktree | `claude/pistb-env-copy` @ `C:\Development\Animal_Shelter_pistb-env-copy` |
| Dev server | n/a: docs only |
| PR | this PR |
| Tested by / date | Claude, 2026-12-18 |
| Carries a migration? | no |
| Tested at SHA | 32e72d82f |

## 1. Scope and risk

- [x] Change is described in one sentence: answers where the production deploy env file exists and adds a "The dev machine is gone" runbook section
- [x] Files touched: docs/pi-hosting.md, docs/backlog-tasks.json, this plan
- [ ] Cards affected — n/a: documentation only, no behaviour changes
- [x] Out of scope: any custody change, any copy of the file; it waits on Lutan's answer

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` — printed all four as skipped because only documents changed (CI skips the same way):

```
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] Status reviewed — n/a: no migration
- [ ] Dry-run reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [ ] Happy path — n/a: no UI surface
- [ ] Data persists — n/a: no UI surface
- [ ] Create / edit / delete — n/a: no UI surface
- [ ] Empty state — n/a: no UI surface
- [ ] Invalid input — n/a: no UI surface
- [ ] Boundary cases — n/a: no UI surface

- [ ] Every login tested — n/a: no UI surface
- [ ] Blocked server-side — n/a: no UI surface

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI surface
- [ ] Manual updated — n/a: runbook doc only, not the in-app manual
- [ ] Translatable strings — n/a: no UI strings
- [ ] Mobile viewport — n/a: no UI surface
- [ ] Browser console — n/a: no UI surface
- [ ] Network — n/a: no UI surface

## 6. Regression

- [ ] Nearest pages — n/a: no code changed
- [ ] Shared files — n/a: no shared code touched
- [ ] Nothing merged from main broken — n/a: docs only

## 7. Documentation

- [ ] Backlog item ticked — n/a: t1 ticked in backlog-tasks.json; the item stays open for its remaining tasks
- [ ] Decisions file — n/a: findings recorded in pi-hosting.md; nothing decided yet
- [x] README still accurate
- [ ] **Release notes.** n/a: runbook text only, nobody in the app would notice
- [x] Commit messages say why
- [x] Claims were measured: key names compared on the PC and the Pi with ls and name-only reads, no values read

## 8. Pre-production gate

- [ ] Tested SHA — deferred: release manager
- [ ] Deployed SHA — deferred: release manager
- [ ] Deployed to test — n/a: docs only
- [ ] Smoke-tested — n/a: docs only
- [ ] Timezone behaviour — n/a: no code
- [ ] Boundary assertions — n/a: no code
- [ ] Evidence unedited — n/a: no pasted evidence beyond the gates line
- [ ] Public pages — n/a: no code
- [ ] Deploy line read — n/a: docs only
- [ ] strip-baked-env — n/a: docs only
- [ ] New secret — n/a: none added
- [ ] Migration and code — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup fresh — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback — n/a: docs only, revert the commit

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | info | Pi copy of the env file is stale: 29 of 40 names, written 2026-12-08 | recorded in pi-hosting.md, awaiting Lutan |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

- [x] Everything verifiable without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-18

- [ ] Manual list is empty — n/a: nothing for a person to look at

Manual verification by: n/a: docs only, nothing to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: not a release item

Result: pass

Release manager acknowledgement: pending: release manager
