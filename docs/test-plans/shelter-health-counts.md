# Feature test plan — shelter-health-counts

## Header

| | |
|---|---|
| Feature | Daily total of open reviews per shelter, and the counts reads behind a health report (0588) |
| Backlog item | `docs/backlog.md` → `#dhlth` (t2 done; t3 and t4 unblocked) |
| Branch / worktree | `claude/shelter-health-counts` @ `C:\Development\Animal_Shelter_shelter-health-counts` |
| Dev server | not started — no UI surface; the job was called through the service role |
| PR | see the PR body |
| Tested by / date | Claude / 2026-12-20 |
| Carries a migration? | yes — `0588_shelter_health_counts.sql` |
| Tested at SHA | `613cc3f73` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — one narrow table, one definition of the total, three guarded reads and a once-a-day write inside the existing timer
- [x] Files/areas touched listed — migration 0588, `src/lib/health/`, `src/app/api/health/snapshot/route.ts`, `src/proxy.ts`, `worker/index.mjs`, the security registry, the harness, the decision file, tasks
- [x] Roles affected identified — none sees a change: no screen reads any of it yet
- [x] Anything explicitly **out of scope** written down — the graph, cards, alerts and thresholds are the next stream's

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main already merged, up to date
- [x] `node scripts/gates.mjs` — four-gate line in the PR body
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main` — `check-migration-numbers`: ok, 0588 against 0587
- [x] `--status` reviewed before applying — dev 588 applied after, 0 pending
- [x] `--dry-run` reviewed — `ok`
- [x] Applied to **dev** and recorded in `schema_migrations` — `applying 0588 … ok`
- [x] File is re-runnable — re-applied once through the harness runner after the writer's columns were renamed (a `drop function if exists` guards the return-type change)
- [x] Existing rows still read correctly after the change — additive: one new table and five new functions, no existing object touched
- [x] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness on dev — `supabase/harness/shelter_health_counts.sql` → `HARNESS OK dhlth` (two shelters; product admin sees both; a shelter's Admin only their own; non-Admin, ordinary login and anon nothing; writer refused to logins; two runs one row per shelter; overlap rows excluded)
- [x] Down-migration written, or the reason one is not needed is stated — not needed: additive; undo is dropping the five functions and the table (header)
- [x] Production apply plan stated for the release manager — 0588 with the next release; `-- consumer` files ship in the same release; the table is empty until the 02:00 UTC tick

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface; the job was called twice on dev through the service role: 29 rows, 0 errors both times, 29 stored rows
- [ ] Data persists — n/a: no UI surface; the stored rows were read back (29, one per shelter)
- [ ] Create / edit / delete all exercised — n/a: no UI surface
- [ ] Empty state renders sensibly — n/a: no UI surface; an empty history reads as no points, and `trend` gives no arrow
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no input; the day-count is clamped in SQL
- [ ] Boundary cases checked — n/a: no UI; trend boundaries (one point, first value zero) are unit-tested

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| product administrator | console counts and history | every shelter | pass (harness) |
| a shelter's Admin | own history | own shelter only | pass (harness) |
| any other login | nothing | nothing | pass (harness) |
| signed out | nothing | refused | pass (harness, claims role=anon) |

- [x] Every role above tested — in the harness
- [x] A role that should not have access is blocked server-side — the harness proves it in the database

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings go through the translation path — n/a: no strings
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — the build gate compiles the proxy and the Worker change; `check-hard-coded-security` clean
- [ ] Any shared file touched checked from a second, unrelated page — n/a: only the proxy's signed-out allow-list gained one POST path, bearer-guarded
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing came in

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` — the task is ticked in `docs/backlog-tasks.json` (t2); the item stays open for t3 and t4
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-20-shelter-health-counts.md`
- [x] `README.md` still accurate — it lists no such tables
- [ ] **Release notes.** — n/a: nothing visible yet; no screen reads these numbers
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned** — total 857 for shelter lanna from the keys, timing from two dev runs

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: the day is `shelter_time_zone()` as every other shelter day; `time-zone-report` owns zones
- [ ] **Boundary or banding change** — n/a: no threshold
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — deferred: release manager
- [ ] Public pages re-checked after a cache purge — n/a: the public site reads none of this

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none; STATUS_ALERT_SITE is already set for the other jobs

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** — yes; the route calls a function that must exist first, so 0588 goes to production before or with the code; an old Worker simply never calls it
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists — n/a: additive only
- [x] Apply plan stated — with the release

### Rollback

- [x] Rollback position stated — code rollback leaves 0588 in place harmlessly (a table and functions nothing else reads)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | First writer had ambiguous column names (OUT parameters vs the table) | fixed — columns renamed `out_*`; harness caught it |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — no UI surface | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-20

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — empty: no UI surface

Manual verification by: n/a: no UI surface

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
