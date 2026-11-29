# Feature test plan

## Header

| | |
|---|---|
| Feature | worker-cron-dies: the scheduled run meters its subrequests so the heartbeat can always write |
| Backlog item | `docs/backlog.md` → `#trcrn` |
| Branch / worktree | `claude/worker-cron-dies` @ `C:\Development\Animal_Shelter_worker-cron-dies` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3002` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-11-29 |
| Carries a migration? | no |
| Tested at SHA | `1b85bfcf2` (code; deployed to test as version `97afd4eb`) |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [ ] Cards affected identified — n/a: Worker cron only; no card, page or control changes
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

Touched: `worker/index.mjs` (scheduled), `worker/heartbeat.mjs` (finishHeartbeat logs a refused write), new
`worker/subrequests.mjs` and its test. Out of scope: making translations fit the budget on test (follow-up for the
planner), the production Worker (Lutan's deploy).

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — all four 0

```
=== gates: typecheck exited 0 after 58s
=== gates: lint exited 0 after 182s
=== gates: test exited 0 after 36s
=== gates: build exited 0 after 78s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised in a rollback harness — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end
- [ ] Data persists — n/a: no page; the heartbeat row was read back from the database instead
- [ ] Create / edit / delete — n/a: no user-facing records
- [ ] Empty state — n/a: no UI
- [ ] Invalid input — n/a: no input
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates)

Happy path: the 16:15 UTC tick on test wrote a heartbeat listing every stage and the subrequest counts (row quoted in
the decision file). Boundary: `worker/subrequests.test.mjs` asserts `left` reaches exactly 0 when only the reserve
remains; the live tick hit that edge (48 of 50, translations skipped).

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| n/a: no page | n/a | n/a | n/a |

- [ ] Every login above tested — n/a: Worker cron change, no page or control
- [ ] Blocked server-side — n/a: no access path changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [ ] Manual updated — n/a: nothing a user operates
- [ ] Translatable strings — n/a: no user strings
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked)
- [ ] Shared file checked from a second page — n/a: no shared UI file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch

Checked: the 16:15 tick's status-alerts (200), calendar-sweep (200) and trial-expiry (200) still ran and reported.
`worker/heartbeat.test.mjs` passes unchanged.

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: no new feature; the one visible effect is System status showing label drafts as failed where they were already silently not running, which is a correct status reading, not a change anyone operates
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: production release manager
- [ ] Deployed SHA matches the tested SHA — deferred: production release manager

### On the deployed build

- [x] Deployed to test: `npm run deploy:test`
- [x] Smoke-tested on `test.lannacare.org` — the happy path works on the deployed Workers build, not just `next dev`
- [ ] Timezone-sensitive behaviour — n/a: nothing derives a date
- [x] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary — not only the case the bug report named.**
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages re-checked — n/a: public pages untouched

### Deploy safety

- [ ] Production ref line read — deferred: production release manager
- [ ] `strip-baked-env` seen — deferred: production release manager
- [ ] New secret/env var — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Migration and reading code together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Fresh backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [x] Rollback position stated, **including what it does not cover**.

Rollback: `npx wrangler rollback --env <env>` reverts the Worker; nothing else changed. It would restore the silent
failure, nothing worse.

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | On test, translations and label drafts still do not run: calendar-sweep (25) and status-alerts (20) spend the budget first | deferred to backlog (for the planner to file) |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-11-29

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person. **If the list is empty, whoever filled the plan may tick this** and write `n/a: <reason>` on the signature below — there is nothing for a person to look at, so nothing is being signed for. If the list is not empty, only the person who looked may tick it

Manual verification by: n/a: no surface for a person to look at; the proof is a database row read back

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: pasted when the PR is opened
- [ ] Handed to the production release manager — pending: at the next release

Result: pass with accepted defects

Release manager acknowledgement: pending: next release
