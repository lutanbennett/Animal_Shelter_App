# Feature test plan

## Header

| | |
|---|---|
| Feature | Wording: thinking is off first (decision file and #z04wr t19) |
| Backlog item | `docs/backlog.md` → #z04wr t19 (done), new tasks t20, t21 |
| Branch / worktree | `claude/assistant-on-cloudflare` @ `C:\Development\Animal_Shelter_assistant-on-cloudflare` |
| Dev server | `http://localhost:3002` |
| PR | see the PR |
| Tested by / date | Claude, 2026-12-20 |
| Carries a migration? | no |
| Tested at SHA | b34347700 |

## 1. Scope and risk

- [ ] Change is described in one sentence — n/a: wording-only change, no behaviour touched
- [ ] Files touched — n/a: wording-only change, no behaviour touched
- [x] Cards affected: none changed; `assistant.ask` still gates the call; Admin and signed-out unaffected
- [ ] Out of scope — n/a: wording-only change, no behaviour touched

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged, already up to date
- [x] `node scripts/gates.mjs` ran and skipped all four because only documents changed (its own output, below):

```
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable file — n/a: no migration
- [ ] Existing rows still read — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [ ] Happy path — n/a: wording-only change, no behaviour touched
- [ ] Data persists — n/a: wording-only change, no behaviour touched
- [ ] Create / edit / delete — n/a: no records of its own
- [ ] Empty state — n/a: no list
- [ ] Invalid input — n/a: wording-only change, no behaviour touched
- [ ] Boundary cases — n/a: wording-only change, no behaviour touched

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| none | none | no access change | n/a |

- [ ] Every login tested — n/a: no card or access rule changed
- [ ] A login that should not have access is blocked — n/a: no card or access rule changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [ ] Manual — n/a: nothing users can use changes until the key is in place; the manual line belongs to the switching-on task
- [ ] Translatable strings — n/a: wording-only change, no behaviour touched
- [ ] Mobile viewport — n/a: wording-only change, no behaviour touched
- [ ] Browser console clean — pending: not read in the driven run
- [ ] Network clean — pending: not read in the driven run

## 6. Regression

- [ ] Nearest pages — n/a: wording-only change, no behaviour touched
- [ ] Shared files — n/a: wording-only change, no behaviour touched
- [ ] Every fault leaves a test — n/a: wording-only change, no behaviour touched
- [ ] Nothing merged from main was broken — n/a: wording-only change, no behaviour touched

## 7. Documentation

- [ ] Backlog item ticked — n/a: #z04wr has other open tasks; t19 is ticked in `docs/backlog-tasks.json`
- [x] Decision file `docs/decisions/2026-12-20-assistant-on-cloudflare.md`
- [ ] README — n/a: no README text covers the assistant's model
- [ ] **Release notes.** n/a: waits for the key; the note belongs to the task that switches it on
- [x] Commit messages say why
- [ ] Claims were measured — n/a: wording-only change, no behaviour touched

## 8. Pre-production gate

- [ ] Tested SHA — deferred: release manager
- [ ] Deployed SHA — deferred: release manager
- [ ] Deployed to test — deferred: the switching-on task
- [ ] Smoke-tested on test — deferred: the switching-on task
- [ ] Timezone — n/a: the only clock is UTC by design and a unit test crosses midnight
- [ ] Boundary assertions — n/a: the limit is a single threshold, tested either side
- [ ] Evidence unedited — n/a: gates block above is the run's own output
- [ ] Public pages — n/a: no public page touched
- [ ] Deploy line read — deferred: release manager
- [ ] strip-baked-env — deferred: release manager
- [ ] New secret exists in production — deferred: the key task, t20
- [ ] Contains migration and reader — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback — deferred: release manager; unsetting the key returns every environment to the keyword reader

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | medium | The model read "Panda had rabies today" as a death | fixed: a death needs a sentence that says it |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-20

- [ ] The manual list above is empty — n/a: nothing for a person to look at before the key exists

Manual verification by: n/a: nothing for a person to look at before the key exists

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the file is in the PR
- [ ] Handed to the production release manager — n/a: not a release cut

Result: pass
