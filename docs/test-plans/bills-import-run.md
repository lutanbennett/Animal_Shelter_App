# Feature test plan — bills-import-run

## Header

| | |
|---|---|
| Feature | Bills converter kind labels match production; preview over the real spreadsheet; image-join feasibility recorded |
| Backlog item | `docs/backlog.md` → #blimp (left open: the import has not run) |
| Branch / worktree | `claude/bills-import-run` @ `C:\Development\Animal_Shelter_bills-import-run` |
| Dev server | not started — no UI surface |
| PR | pending |
| Tested by / date | Claude / 2026-12-11 |
| Carries a migration? | no |
| Tested at SHA | `9885771f5` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — two kind labels in the converter map corrected, the real file previewed, join feasibility measured
- [x] Files/areas touched listed — `scripts/bills-import-convert.mjs`, `scripts/bills-import-dryrun.mjs`, `docs/backlog-tasks.json`, a decision file, this plan
- [ ] Cards affected identified — n/a: no card, page or permission changed; offline scripts only
- [x] Out of scope written down — no bills written; the image join was not run (no image set or file names here); correction screens belong to #bedit

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` closing lines, as printed:

```
=== gates: lint exited 0 after 180s
=== gates: test exited 0 after 119s
gates: typecheck=skipped lint=0 test=0 build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on main — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised against real rows — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — converter then the real parseBillImport over the real file: 1,133 accepted, 0 rejected
- [ ] Data persists — n/a: nothing is written anywhere
- [ ] Create / edit / delete — n/a: no UI or writes
- [ ] Empty state — n/a: no UI surface
- [ ] Invalid input rejected — n/a: the importer's own rejections are unchanged
- [ ] Boundary cases — n/a: kind labels only; exact-string matching is the boundary and the dry run proves both labels match

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | nothing new | unchanged | n/a: no surface |
| signed out | nothing new | unchanged | n/a: no surface |

- [ ] Every login above tested — n/a: no access rule or page changed
- [ ] A login without access blocked server-side — n/a: no access rule or page changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings — n/a: no UI strings
- [ ] Mobile viewport — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The nearest things still work — scripts/bills-import-convert.test.mjs ran inside `npm test`, exit 0
- [ ] Shared file touched checked from a second page — n/a: no shared app file touched
- [x] Nothing merged from main during sync was broken by this branch — test and lint pass after sync

## 7. Documentation

- [ ] Backlog item ticked — n/a: #blimp stays open, the import has not run; its tasks were updated in docs/backlog-tasks.json
- [x] Design choices recorded — docs/decisions/2026-12-11-bills-import-preview-and-image-join.md
- [x] README.md still accurate — no behaviour it describes changed
- [ ] **Release notes.** n/a: offline scripts only, nobody in the shelter or Admin would notice
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decisions were measured, not reasoned — every count came from running the converter, the real importer check and a date+amount tally on the real file

## 8. Pre-production gate

### Tested build
- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
### On the deployed build
- [ ] Deployed to test — n/a: scripts only, nothing deploys
- [ ] Smoke-tested on test — n/a: scripts only, nothing deploys
- [ ] Timezone-sensitive behaviour — n/a: no date logic changed
- [ ] Boundary or banding change — n/a: no banding changed
- [ ] Evidence pasted is the tool's actual output — n/a: gate lines above are verbatim
- [ ] Public pages re-checked — n/a: no public page touched
### Deploy safety
- [ ] deploy line read — n/a: scripts only, nothing deploys
- [ ] strip-baked-env seen — n/a: scripts only, nothing deploys
- [ ] New secrets exist — n/a: none added
### Migration ordering
- [ ] Migration and reading code together — n/a: no migration
- [ ] production dry-run — n/a: no migration
- [ ] backup for destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration
### Rollback
- [ ] Rollback position stated — n/a: nothing deployed; revert the commit

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | Kind-label amendment of 2026-12-11 had not reached main | fixed here |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-11

### Manual verification

- [x] The manual list above is empty, so there is nothing for a person to look at
Manual verification by: n/a: no UI surface and nothing left for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: pasted when the PR opens
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass

Release manager acknowledgement: pending: not a release
