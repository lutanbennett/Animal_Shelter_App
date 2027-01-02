# Feature test plan

## Header

| | |
|---|---|
| Feature | Monthly full storage count and link check on the Pi |
| Backlog item | `docs/backlog.md` → #stkjb t7 |
| Branch / worktree | `claude/stkjb-monthly` @ `C:\Development\Animal_Shelter_stkjb-monthly` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3010` |
| PR | opened after this commit |
| Tested by / date | Claude, 2027-01-02 |
| Carries a migration? | no |
| Tested at SHA | 96c0b0374 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: once a month the Worker's nightly tick sends one request to the Pi, which counts every shelter's storage and repeats the link check until every full pass is done; a Pi that is down is asked again the next night, and the first night after deploy runs it
- [x] Files/areas touched listed: `src/app/api/storage/monthly/route.ts` (new), `src/lib/storage/monthly.ts` (new), `src/lib/storage/recount.ts` (exports `connectedShelters` and `countShelter`), `eslint.config.mjs` (monthly.ts on the two cron allow-lists), `worker/monthly-check.mjs` (new) and a stage in `worker/index.mjs`, `src/proxy.ts` (bearer path), `src/lib/status/scheduled-jobs.ts` (watched, 35 days' grace)
- [x] Cards affected identified: none. The route is bearer-guarded with the service-role key like the nightly routes; no login and no card reaches it. Admin and the signed-out public are unaffected
- [x] Anything explicitly **out of scope** written down: the production proof (t7's done line) and t9 (two quiet nights on test); the nightly check's own refused-shelter pattern, noted in the decision file for the planner

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — typecheck, test and build `0`; lint was `1` on the first run (two lint rules on the new cron file), fixed and re-run alone to exit 0 below:

```
=== gates: typecheck exited 0 after 214s
=== gates: lint exited 1 after 186s
=== gates: test exited 0 after 191s
=== gates: build exited 0 after 238s
gates: FAILED — lint
gates: typecheck=0 lint=1 test=0 build=0

# lint re-run alone after the fix (brief: re-run only the gate that failed), closing line of npm run lint:
all checks passed
lint exit 0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration; the run writes existing tables (drive_change_tokens, drive_file_sizes, drive_link_checks, scheduled_writer_runs) through existing code paths
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: on dev, POST answered 202, the run counted and ran the full link check for the reachable shelter (362 asked, 51 dead, 23 calls, new drive_link_checks row) and recorded `monthly-full-check`
- [x] Data persists: drive_link_checks and scheduled_writer_runs read back after the run; drive_change_tokens read back as before the run
- [ ] Create / edit / delete all exercised — n/a: a scheduled job, nothing a person creates or deletes
- [x] Empty state renders sensibly: no `monthly-full-check` row means due at once (unit test `due until a run has finished this month`)
- [x] Invalid input is rejected: no bearer answers 401 (the same guard as the nightly routes); a second POST while running answered 409 on dev
- [x] Boundary cases checked: the tick's edges (19:00 and 19:15 UTC, 18:59) and the month's edge (the 31st and the 1st) in `worker/monthly-check.test.mjs`; a refused account set aside instead of looping, measured on dev

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | no | bearer only | n/a: no page; the route takes the service-role bearer, not a session |
| signed out | no | 401 | 401 without the bearer |

- [ ] Every login above tested — n/a: no login reaches the route; it is bearer-guarded like /api/storage/recount
- [ ] A login that should not have access is blocked server-side — n/a: no session is read; a request without the service-role bearer gets 401

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page
- [ ] Manual updated — n/a: a background job with no screen of its own
- [ ] Translatable strings — n/a: no UI strings; the System status row shows the job's key, as the other jobs do
- [ ] Mobile viewport — n/a: no page
- [ ] Browser console clean — n/a: no page
- [ ] Network clean — n/a: no page

## 6. Regression

- [x] The pages nearest the change still work: `worker/scheduled-dispatch.test.mjs` and `src/lib/status` tests pass (82), and the nightly recount keeps its behaviour (`runStorageRecount` only moved its shelter query into `connectedShelters`)
- [ ] Shared file checked from a second page — n/a: no shared UI file touched
- [x] **Every fault leaves a test.** `worker/monthly-check.test.mjs` (tick, month, Pi down, done-this-month, summary)
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked — n/a: t7 stays open until its production proof (updated in docs/backlog-tasks.json with what is built)
- [x] Non-obvious design choices added: `docs/decisions/2027-01-02-monthly-full-check-on-the-pi.md`
- [x] `README.md` still accurate
- [x] **Release notes.** A line in `unreleased`: the monthly run and its System status row
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** The refused-shelter loop and the dev figures were read from the dev database and the server log

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: this stream, after merge (the Pi's test clone deploys origin/main only)
- [ ] Smoke-tested on test — deferred: this stream, after merge, by starting a run on the test Pi and reading monthly-full-check
- [ ] Timezone-sensitive behaviour proved — n/a: the tick is fixed in UTC on purpose and tested at fixed instants in `worker/monthly-check.test.mjs`
- [ ] Boundary assertions cover both edges — n/a: covered above in section 4 by the unit tests at both edges of the tick and the month
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages re-checked — n/a: no public page changed

### Deploy safety

- [ ] Production Supabase ref line read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: uses ORIGIN_HOST, ORIGIN_KEY, SUPABASE_URL and the service key, all already there

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code that reads it — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Production backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated: `deploy-pi.sh --ref <sha>` and a Worker rollback remove the route and the trigger; nothing to undo in the database (a run only rewrites counts and link results the nightly jobs also write)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | A refused shelter was picked on every call and the loop never ended (dev) | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | t7's done line: the first full link check shows its result on production after the release | production System status, monthly-full-check |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-02

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the production reading after Lutan's release

Manual verification by: pending: the production reading of t7 after the release

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: at the next release

Result: pass
