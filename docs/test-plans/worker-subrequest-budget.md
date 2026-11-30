# Feature test plan

## Header

| | |
|---|---|
| Feature | worker-subrequest-budget: the calendar sweep stops scaling with the number of shelters, and the sweep alternates with translations and label drafts so neither is starved on every tick |
| Backlog item | `docs/backlog.md` → `#7dicq` (left open: production clause, see section 7) |
| Branch / worktree | `claude/worker-subrequest-budget` @ `C:\Development\Animal_Shelter_worker-subrequest-budget` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3006` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-11-30 |
| Carries a migration? | no |
| Tested at SHA | `39f510b78` (code; deployed to test as version `6cc3cf03`, replacing `afbd96f4`, which replaced `2cf38b50`). Later commits add only docs |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs)
- [ ] Cards affected identified — n/a: Worker cron and a service-role route only; no card, page or control changes
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised

Touched: `worker/index.mjs` (scheduled order), `worker/subrequests.mjs` (meter published for the run, `sweepGoesFirst`),
`worker/writer-runs.mjs` (`stood aside` records nothing), `src/app/api/calendar/sweep/route.ts` (preload, budget),
`src/lib/clinics/calendar-sync.ts` (dead token asked once, budget-aware loop), `src/lib/google/shelter-calendar-credentials.ts`
(two-query preload), new `src/lib/subrequest-budget.ts`; tests for the meter and writer runs. Out of scope: the production
Worker (Lutan's deploy) and production's heartbeat reading (for the planner); `calendar-poll.ts` and `alerts.ts` (`#sccs7`).

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (only backlog files came in; the gates above ran after it, on `39f510b78`)
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — all four 0

```
=== gates: typecheck exited 0 after 8s
=== gates: lint exited 0 after 150s
=== gates: test exited 0 after 37s
=== gates: build exited 0 after 64s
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
- [ ] Data persists — n/a: no page; the heartbeat row read back from dev is the persisted evidence (section 8)
- [ ] Create / edit / delete all exercised — n/a: no create, edit or delete surface
- [ ] Empty state renders sensibly — n/a: no page
- [ ] Invalid input is rejected — n/a: no input; the route's bearer check is unchanged
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates)

Happy path: the deployed test Worker's tick, read back in section 8. Boundaries: `sweepGoesFirst` alternates on
consecutive ticks at 15 and 30 minutes and falls back to 15 on an unreadable cron; the meter is published and withdrawn;
`stood aside` records nothing while `even going first` is a failure (`worker/*.test.mjs`).

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a: no page changed | n/a | n/a |
| signed out | `/api/calendar/sweep` | 401 without the service-role bearer, unchanged | not re-tested; the check is untouched |

- [ ] Every login above tested — n/a: no card-governed surface; the route's bearer check is not changed
- [ ] Server-side block — n/a: no card-governed surface

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page
- [ ] Manual updated — n/a: nothing a user reads changed
- [ ] Translatable strings — n/a: heartbeat text is an operator log, not a translated string
- [ ] Mobile viewport — n/a: no page
- [ ] Browser console clean — n/a: no page
- [ ] Network clean — n/a: no page

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked)
- [ ] Shared file checked from a second page — n/a: the shared lib changed is `resolveShelterCalendar`, whose answer outside a sweep is the unchanged per-shelter read; no page was loaded
- [x] Nothing merged from `main` during `sync` was broken by this branch

Checked: the status-alerts, trial-expiry and heartbeat stages on the deployed tick (section 8).

## 7. Documentation

- [ ] Backlog item ticked — n/a: `#7dicq`'s production clause is outstanding (production's heartbeat must be read by the planner; the production Worker deploy is Lutan's)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [ ] `README.md` still accurate — n/a: README does not describe the cron's stages
- [ ] **Release notes.** — n/a: the production Worker deploy is Lutan's and is outstanding — the note goes in the PR that closes that step
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [x] Deployed SHA matches the tested SHA — `deploy.mjs` prints both the target project and the short SHA; read that line, do not assume it

### On the deployed build

- [x] Deployed to test: `npm run deploy:test`
- [x] Smoke-tested on `test.lannacare.org` — the happy path works on the deployed Workers build, not just `next dev`
- [ ] Timezone-sensitive behaviour — n/a: the alternation counts UTC epoch ticks and has no notion of a Thai day
- [x] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary**
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages re-checked after a cache purge — n/a: no public page changed

Final version `6cc3cf03` (from `39f510b78`, replacing `afbd96f4`), deployed 12:10 UTC. Read back from `status_alert_runs` on dev, one tick of each order:

```
2026-11-30T12:15:38.68646+00:00
heartbeat: fired (*/15 * * * *); status-alerts: 200; merch-supplier-emails: not due; report-photo-retention: not due; trial-expiry: 200 none due; 5 trial(s) open, next ends 2026-12-03 (trial-1), 2 with no end date; order: translations and label-drafts first this tick (they alternate); translations: drafted 2, failed 0; label-drafts: skipped, no label login configured; skipped; calendar-sweep: 200; subrequests: heartbeat 1, status-alerts 21, merch 0, photo-retention 0, trial-expiry 2, translations 6, label-drafts 1, calendar-sweep 13 = 44 of 50 (a floor)

2026-11-30T12:30:39.009628+00:00
heartbeat: fired (*/15 * * * *); status-alerts: 200; merch-supplier-emails: not due; report-photo-retention: not due; trial-expiry: 200 none due; 5 trial(s) open, next ends 2026-12-03 (trial-1), 2 with no end date; order: calendar-sweep first this tick (they alternate); calendar-sweep: 200; translations: drafted 2, failed 0; label-drafts: skipped, no label login configured; skipped; subrequests: heartbeat 1, status-alerts 21, merch 0, photo-retention 0, trial-expiry 2, calendar-sweep 13, translations 6, label-drafts 1 = 44 of 50 (a floor)
```

The first deploy of this branch (`afbd96f4`) finished 11:15, 11:45 and 12:00 at 44 of 50, but its 11:30 tick (sweep first) did not finish; the start-only-if-it-fits guard in `39f510b78` is the response (decision file).

### Deploy safety

- [ ] Production project ref line read — deferred: Lutan (production Worker deploy)
- [ ] `strip-baked-env` seen — deferred: Lutan (production Worker deploy)
- [ ] New secret/env var in production — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Migration and code together — n/a: no migration
- [ ] Production dry run — n/a: no migration
- [ ] Fresh backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [x] Rollback position stated, **including what it does not cover**

`npx wrangler rollback --env <env>` to the previous Worker version; no schema to revert. It does not restore the
`attach_to_worker` flag cleared on dev's `trial-9.proof.invalid` row, which is deliberate (a `.invalid` host cannot attach).

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | major | Cron overspent its 50 subrequests from 00:30 UTC: heartbeat unfinished, writer runs unrecorded | fixed |
| 2 | major | One sweep-first tick (11:30) overran: late stages could start on a sliver of budget | fixed in `39f510b78`; that tick's exact cause not established |
| 3 | minor | `trial-9.proof.invalid` left marked to attach on dev, which every test deploy would pass as `--domain` | fixed on dev at Lutan's instruction; the cause is for the planner |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none: nothing here has a screen | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-11-30

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person. **If the list is empty, whoever filled the plan may tick this** and write `n/a: <reason>` on the signature below — there is nothing for a person to look at, so nothing is being signed for. If the list is not empty, only the person who looked may tick it

Manual verification by: n/a: no screen changed; the proof is the heartbeat row read back

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links this file
- [ ] Handed to the production release manager — pending: the next production release

Result: pass

Release manager acknowledgement: pending: next production release
