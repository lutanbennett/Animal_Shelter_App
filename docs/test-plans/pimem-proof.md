# Feature test plan

## Header

| | |
|---|---|
| Feature | #pimem t5: the Pi build memory cap proven on the Pi |
| Backlog item | `docs/backlog.md` → #pimem (task t5 in `docs/backlog-tasks.json`) |
| Branch / worktree | `claude/pimem-proof` @ `C:\Development\Animal_Shelter_pimem-proof` |
| Dev server | n/a, no code changed |
| PR | opened from this branch |
| Tested by / date | Claude, 2027-01-02 |
| Carries a migration? | no |
| Tested at SHA | origin/main 2027-01-02 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the 0.65.1 release built all three Pi sites from an emptied cache with no NODE_OPTIONS typed, so t5 is ticked (the 0.65.1 record had ticked it too)
- [x] Files/areas touched listed: `docs/backlog-tasks.json`, `docs/release-handover.md` (no change in the end: the 0.65.1 record rewrote section 1a itself), this plan
- [ ] Cards affected identified — n/a: no code, no access change
- [x] Anything explicitly **out of scope** written down: building on the Mac mini is #pimem t4

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — n/a: branch cut from origin/main today and holds only docs; CI checks the merge
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: lint SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: test SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: build SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] status reviewed — n/a: no migration
- [ ] dry-run reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: release 0.65.1 (Release session, 2027-01-02): production, UAT and test Pi builds each passed first time after 1.1 GB of .next/cache was removed, no NODE_OPTIONS typed, max-old-space-size=3072 seen in the running build
- [ ] Data persists — n/a: nothing written
- [ ] Create / edit / delete — n/a: nothing written
- [ ] Empty state — n/a: no UI
- [ ] Invalid input — n/a: no UI
- [ ] Boundary cases — n/a: no code

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a | no page changed | | |

- [ ] Every login above tested — n/a: no page or access changed
- [ ] Server-side block — n/a: no page or access changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI
- [ ] Manual — n/a: no UI
- [ ] Translatable strings — n/a: no UI
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console — n/a: no UI
- [ ] Network — n/a: no UI

## 6. Regression

- [ ] Nearest pages — n/a: no code changed
- [ ] Shared file touched — n/a: no shared code touched
- [ ] **Every fault leaves a test.** — n/a: this PR fixes no fault; the fix shipped in #3068
- [ ] Nothing merged from main broken — n/a: docs only

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch**: task t5 ticked in `docs/backlog-tasks.json`; the item stays open on its other tasks
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: the design is in `2027-01-02-pi-build-heap-cap.md` (#3068); this PR only records the proof
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: no user would notice; a release-process change, not the app
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** The proof is the release session's own reading of the Pi builds

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is tip of main — n/a: docs only, nothing deployed
- [ ] Deployed SHA matches — n/a: docs only, nothing deployed

### On the deployed build

- [ ] Deployed to test — n/a: docs only
- [ ] Smoke-tested — n/a: docs only
- [ ] Timezone — n/a: docs only
- [ ] Boundary — n/a: docs only
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages — n/a: docs only

### Deploy safety

- [ ] deploy line — n/a: docs only
- [ ] strip-baked-env — n/a: docs only
- [ ] New secret — n/a: docs only

### Migration ordering — *skip if no migration*

- [ ] Both migration and code — n/a: no migration
- [ ] production dry-run — n/a: no migration
- [ ] backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [ ] Rollback — n/a: docs only, nothing to roll back

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | none | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-02

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: nothing for a person to look at; docs only

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass
