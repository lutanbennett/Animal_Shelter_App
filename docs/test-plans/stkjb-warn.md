# Test plan: stkjb-warn

## Header

| | |
|---|---|
| Feature | System status warns when a scheduled job has not run for over two days |
| Backlog item | `docs/backlog.md` → #stkjb t3 |
| Branch / worktree | `claude/stkjb-warn` @ `C:\Development\Animal_Shelter_stkjb-warn` |
| Dev server | `http://localhost:3002` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-29 |
| Carries a migration? | no |
| Tested at SHA | de58668ec |

## 1. Scope and risk

- [x] The Scheduled jobs tile warns in plain words when a Worker job has no row or none for over 48 hours, as #stkjb t3 asked
- [x] Areas: `src/lib/status/scheduled-jobs.ts`, `health.ts`, en/th dictionaries, `releases.ts`
- [x] Platform tile only (product administrators); no card changes; the signed-out public is not affected
- [x] Out of scope: the Drive link check itself (t2), the calendar queue (t1), mailing amber warnings

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` merged `origin/main` cleanly
- [x] `node scripts/gates.mjs` output:

```
=== gates: typecheck exited 0 after 128s
=== gates: lint exited 0 after 136s
=== gates: test exited 0 after 108s
=== gates: build exited 0 after 244s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path: `/platform` on dev shows the warning for `storage-recount` (no row there), in English and Thai, and "last ran" for the others
- [ ] Data persists — n/a: nothing is written
- [ ] Create, edit, delete — n/a: a read-only tile
- [x] Empty state: a job with no row is the warning itself
- [ ] Invalid input — n/a: no input
- [x] Boundaries: 48 h, 49 h, 1 h, repeated failure and no row are unit tested
- [x] Role matrix: the page and its gate are unchanged; driven as a product administrator only
- [ ] Every login tested — n/a: no access change
- [ ] Blocked login refused server-side — n/a: no access change

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [ ] Manual updated — n/a: the manual has no text about these lines
- [ ] Translation path — n/a: fixed dictionary wording in en and th; Lao falls back to English
- [ ] Mobile viewport — n/a: one more sentence in an existing wrapping tile
- [ ] Browser console — n/a: server-rendered wording only, driven headless without a console capture
- [ ] Network — n/a: no new request

## 6. Regression

- [x] The other lines on the same tile still read correctly on `/platform`
- [ ] Shared files loaded from a second page — n/a: only new dictionary keys and a release note line
- [x] Every fault leaves a test: `src/lib/status/scheduled-jobs.test.mjs`
- [x] Nothing from `main` was broken by the sync (gates above)

## 7. Documentation

- [x] Task t3 ticked in `docs/backlog-tasks.json`
- [x] Decision: `docs/decisions/2026-12-29-overdue-scheduled-job-warning.md`
- [ ] README — n/a: nothing it describes changed
- [x] **Release notes.** One `platform` line in `unreleased`
- [x] Commit messages say why
- [x] Claims measured: the tile's earlier behaviour read from `health.ts`, `drive-links` watch date from `git log` (64f7c0de7)

## 8. Pre-production gate

- [ ] Tested SHA and deployed checks — deferred: release manager
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback — n/a: wording and a pure function; redeploying the previous build reverts it

## Defects found

None.

## Left for manual verification

None.

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-29

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: nothing needs a person to look

### Result

- [x] No open defects
- [x] Checklist in the PR
- [ ] Handed to the production release manager — pending: the release

Result: pass

Release manager acknowledgement: pending: the release
