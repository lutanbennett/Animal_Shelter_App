# Feature test plan — dead-calendar-token

## Header

| | |
|---|---|
| Feature | `calendar-cron` names and judges each poll row; the calendar poll mails once when its Google sign-in is refused and once when it works again |
| Backlog item | `docs/backlog.md` → `#9mln7` |
| Branch / worktree | `claude/dead-calendar-token` @ `C:\Development\Animal_Shelter_dead-calendar-token` |
| Dev server | not started — no page changes; the check and the mail are server-side |
| PR | opened from this commit |
| Tested by / date | Claude / 2026-12-01 |
| Carries a migration? | no — reads `0459` (`calendar_sync_state.dead_alerted_at`), merged first as its own PR, #1974 |
| Tested at SHA | `1e08fad2a` (after sync with `origin/main`, which brought #1974 `0459` and the backlog tag guard) |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — the check names each poll row and a dead one makes it say so (the item's proof line), and a calendar sign-in that stops refreshing now raises mail, as Drive's does
- [x] Files/areas touched listed — `scripts/lib/readonly-checks.mjs` (`calendar-cron`), `scripts/lib/calendar-poll-rows.mjs` + test, `src/lib/clinics/calendar-poll.ts`, `src/lib/clinics/calendar-dead-alert.ts`, `src/lib/clinics/calendar-dead-words.ts` + test, the decision file, the backlog tick, this plan. **`src/lib/status/health.ts` was not touched**
- [x] Cards affected identified — none: no access rule, page or control changed. The mail goes to a shelter's admins by the `roles.is_admin` flag (`adminEmailsOf`), or to the product administrators for the environment calendar; neither is a card question, and no role is read by name
- [x] Anything explicitly **out of scope** written down — naming the dead production row (the planner's reading), any reconnect (Lutan's), the status page (decision file, section on deliverable 7), and the working poll path (nothing stops or skips a poll)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly, bringing #1974 (`0459`) and the backlog tag guard; `check-backlog-tags.mjs --base origin/main` then passed: "every changed item's tag was changed, re-stamped or removed"
- [x] `node scripts/gates.mjs` ends with the four-gate line, every code `0`:

```
=== gates: typecheck exited 0 after 50s
=== gates: lint exited 0 after 172s
=== gates: test exited 0 after 43s
=== gates: build exited 0 after 153s

gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration in this PR; `0459` is #1974's
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration in this PR
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration in this PR
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration in this PR; `0459` was applied to dev from #1974
- [ ] File is re-runnable — n/a: no migration in this PR
- [x] Existing rows still read correctly after the change — `node scripts/check-production.mjs calendar-cron --env test` read dev's three real poll rows and named each (output below)
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration in this PR; #1974's harness covered `0459`
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration in this PR
- [ ] Production apply plan stated for the release manager — n/a: no migration in this PR; see section 8 for the ordering this code needs

## 4. Functional checks

- [x] Happy path works end to end — the check, run against dev on 2026-12-01, named three rows and caught a failing one the old verdict called healthy:

```
verdict: healthy: trigger firing and the app is writing real runs
poll [shelter lanna, calendar #682cc514, row made 2026-10-20T13:22:02.398363+00:00]: NOT POLLED (left behind) - another calendar of the same shelter is being polled now; no connection row (environment calendar, or never connected); ...
poll [shelter lanna, calendar #4de261f5, row made 2026-10-22T06:15:43.143806+00:00]: FAILING every run; no connection row (environment calendar, or never connected); last run 2026-12-01T09:00:49.751+00:00, last ok 2026-11-19T09:45:44.576+00:00, sync cursor held, error: Calendar token refresh failed (400): Bad Request
poll [shelter lanna, calendar #11f59f0a, row made 2026-11-22T10:00:48.023058+00:00]: NOT POLLED (left behind) - another calendar of the same shelter is being polled now; ...
poll verdict: NOT HEALTHY: shelter lanna calendar #4de261f5 is failing (0 live)
```

- [ ] Data persists — pending: the mail's stamp (`dead_alerted_at`) is written by the Worker's cron, which runs only on a deployed build; the decision (when to stamp, when to clear) is unit-tested, the write is not yet observed
- [ ] Create / edit / delete all exercised — n/a: nothing is created or deleted by a person; the stamp's set and clear are the cron's
- [ ] Empty state renders sensibly — n/a: no page; the check's empty case prints `poll: no calendar_sync_state row (the poll has never run).` and `poll verdict: no poll has ever run`
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no input
- [x] Boundary cases checked — `scripts/calendar-poll-rows.test.mjs` (7 tests: live, left behind by a different calendar, left behind by a newer environment row, stopped while connected, stopped environment row with nothing else polled, failing while the cron fires, marked dead with and without mail) and `src/lib/clinics/calendar-dead-words.test.mjs` (5 tests: 400 and 401 are dead, 503 / 404 / timeout / null are not; the account is named; no account means "check first"; the environment mail sends nobody to Settings)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | nothing new on screen; receives the dead/recovered mail for a calendar connected from Settings | as built | n/a — no page; mail recipients are `adminEmailsOf` (the `roles.is_admin` flag), unchanged |
| signed out | nothing | nothing | n/a — no route added |

- [ ] Every login above tested — n/a: no page, route or card changed
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed; the check is a script and the mail is the cron's

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page
- [ ] Manual updated — n/a: no screen changed; the mail explains itself
- [ ] Translatable strings go through the translation path — n/a: the mail is English, as Drive's dead-token mail (`shelter-drive-alert.ts`) and the poll's cancellation mail are
- [ ] Mobile viewport (375px) — n/a: no page
- [ ] Browser console clean — n/a: no page
- [ ] Network clean — n/a: no page

## 6. Regression

- [x] The pages nearest the change still work — the poll's working path is unchanged except for selecting one more column and adding it to two upserts; the build gate compiles it and the test gate runs the existing calendar tests (`calendar-readers-per-shelter`, `cron-names-own-shelter`)
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared UI file touched; `readonly-checks.mjs` is shared by every check, and `check-production.mjs` loads it (the `--env test` run above)
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates ran after the sync

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — `#9mln7`, ticked on the instrument being fixed as the brief allows, its `waiting:` tag removed, with a note that the dead production row is not yet named. Searched the backlog for `calendar_sync_state`, `calendar-cron`, `dead_alerted_at` and `token refresh`: no other open item is closed by this
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-01-dead-calendar-token.md`
- [x] `README.md` still accurate — it does not describe `calendar-cron`'s output or the calendar mail
- [ ] **Release notes.** — n/a: Admins would notice the mail, but only after `0459` is applied to production and the Worker is deployed, which is Lutan's; the note belongs with that release
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned** — the dev reading is quoted from a run; the production prediction (a row left behind) is written as a prediction, not a finding

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager; on test the environment calendar is failing today, so the first cron after deploy should mail the product administrators once and stamp `#4de261f5`
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing here derives a date; the 45-minute staleness is an elapsed time
- [x] **Boundary or banding change** — the 45-minute line is tested on both sides (a row run 15 minutes ago is live; rows run on 22 and 23 November are not), and a 400/401 against 503/404/timeout
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — deferred: release manager, for the deploy output; the check and gates output above is unedited
- [ ] Public pages re-checked after a cache purge — n/a: the public site reads none of this

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** — no, but this code reads `0459` on every poll: **`0459` must be applied to production before the Worker deploy that carries this**, or the poll's cursor read fails
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists — n/a: no migration here; `0459` is additive
- [x] Apply plan stated — `0459` first, then the Worker deploy

### Rollback

- [x] Rollback position stated — rolling the code back leaves `0459`'s column, which older code ignores; nothing else to undo

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 2 | low | CI `script-integrity`: the mail-wording test used the shelter's real name as a fixture (`check-no-lanna-literal`) | fixed — neutral "Example Shelter" |
| 1 | info | On dev, Lanna's environment calendar `#4de261f5` has failed every run since 2026-11-19 (`400: Bad Request`); the old check called it healthy | not this PR's to fix: a test-environment sign-in, reported in the PR body for the planner |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Which production poll row is dead, and what it was syncing | `node scripts/check-production.mjs calendar-cron`, bare, from the main checkout (the planner) |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-01

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the planner's production reading

Manual verification by: pending: the planner runs calendar-cron on production and records which row is dead

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it and quotes the readings
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
