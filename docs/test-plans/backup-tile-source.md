# Feature test plan

## Header

| | |
|---|---|
| Feature | Daily backup tile: neutral "Can't tell yet" state; no Drive look on the Pi |
| Backlog item | `docs/backlog.md` -> `#bkloc` (left open: needs the production Pi release) |
| Branch / worktree | `claude/backup-tile-source` @ `C:\Development\Animal_Shelter_backup-tile-source` |
| Dev server | `http://localhost:3006` |
| PR | see the PR this file is in |
| Tested by / date | Claude, 2026-12-02 |
| Carries a migration? | no |
| Tested at SHA | f7fd0a8c8 |

## 1. Scope and risk

- [x] Change is one sentence: a missing backup status file now shows a neutral "Can't tell yet" tile, and the Pi no longer looks in Drive; matches `#bkloc`
- [x] Files touched: `health.ts`, `backup-tile.ts` (+test), `health-tiles.tsx`, `pi-jobs.ts` wording, en/th dictionaries, a decision file, this plan
- [ ] Cards affected — n/a: no access change, display wording only
- [x] Out of scope: the Worker alert run (still judges by the Drive look), the production Pi release (Lutan's)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged ("Already up to date")
- [x] `node scripts/gates.mjs` closing lines, as printed (the run was piped through `tail`, so only the last gate's timing line was kept):

```
=== gates: build exited 0 after 431s

gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration items — n/a: no migration

## 4. Functional checks

- [x] `backup-tile.test.mjs` pins the cases: settings fault, not reported, none, not found, ok, stale (6 assertions pass); `pi-jobs.test.mjs` still passes
- [ ] Driven in the browser on dev — n/a: the Pi branch only runs when production is rendered by the Pi, so dev cannot show the three states; covered by the unit test
- [ ] Production tile reading — pending: the production Pi release (Lutan's), then the job run once by hand
- [ ] Every login tested and server-side block — n/a: no access change

## 5. Cross-cutting

- [x] Translations: English and Thai strings added together
- [ ] Nav, manual, mobile, console, network — n/a: one line of tile text

## 6. Regression

- [ ] Shared file touched checked from a second page — n/a: only the status tile uses it
- [x] Gates green on the merged tree

## 7. Documentation

- [ ] Backlog item ticked — n/a: `#bkloc` stays open until the production tile reads correctly
- [x] Decision file `docs/decisions/2026-12-02-backup-tile-not-reported-state.md`
- [ ] README still accurate — n/a: unchanged
- [ ] **Release notes.** — n/a: the fix reaches production only with the production Pi release, still outstanding
- [x] Commit messages say why
- [x] Claims were measured: tests run, gates run

## 8. Pre-production gate

- [ ] Release-manager items — deferred: release manager; production deploy is Lutan's
- [ ] Other pre-production lines — n/a: no migration, secret, date logic or public page

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none | n/a |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | nothing | n/a |

## Sign-off

- [x] Everything verifiable without human eyes was run, not assumed
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-02

### Manual verification

- [ ] The manual list is empty — n/a: the production reading waits on the release

Manual verification by: n/a: nothing to look at before the production release

### Result

- [x] Open defects are fixed or accepted
- [ ] Checklist pasted into the PR — pending: pasted when the PR is opened
- [ ] Handed to the production release manager — pending: the release manager's pre-deploy pass

Result: pass

Release manager acknowledgement: pending: release manager
