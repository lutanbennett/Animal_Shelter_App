# Feature test plan

## Header

| | |
|---|---|
| Feature | The scheduled-jobs check judges the Pi's timers and cron lines, and prints what it cannot see |
| Backlog item | `docs/backlog.md` → `#abt3d` |
| Branch / worktree | `claude/scheduled-jobs-see-the-pi` @ `C:\Development\Animal_Shelter_scheduled-jobs-see-the-pi` |
| Dev server | not used: no page changed |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-01 |
| Carries a migration? | no |
| Tested at SHA | acba62c19 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs) — `scripts/lib/scheduled-jobs.mjs`, `scripts/check-scheduled-jobs.mjs`, `scripts/check-scheduled-jobs.test.mjs`, new `scripts/pi/scheduled-jobs.json`, decision file, backlog tick
- [ ] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected — n/a: a lint-time check script; no card, page or access changes
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised — live Pi state, GitHub Actions schedules and `cron.job` rows, named in the check's own output and the decision file

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, each `<N>` that gate's own exit code, and every `<N>` is `0`.**

```
=== gates: typecheck exited 0 after 154s
=== gates: lint exited 0 after 421s
=== gates: test exited 0 after 68s
=== gates: build exited 0 after 284s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR (runs the same four gates, among its other checks). — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`) — n/a: no migration
- [ ] Existing rows still read correctly after the change (checked against real dev data) — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager (which file, which project, when) — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — `node scripts/check-scheduled-jobs.mjs` before: 7 Worker jobs, exit 0; after: the same 7 unchanged plus `pi:drive-mirror`, `pi:spare-clone`, `pi:backup` and the coverage lines, exit 0
- [ ] Data persists — reload the page and the change is still there — n/a: no page, no data written
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: read-only check
- [x] Empty state renders sensibly (no rows yet) — a missing `scripts/pi/scheduled-jobs.json` is reported as a problem, not read as clean
- [x] Invalid input is rejected with a readable message, not a crash — invalid JSON and an unknown `kind` each give a named problem
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates) — fixtures: undeclared timer, removed timer, moved schedule, undeclared cron line, removed declared cron line, mirror with no `archived_at`; and the real `drive-mirror.mjs` at `9c95aa4c3^` and `3d4093389^` both named

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| none: no page | — | — | — |

- [ ] Every login above tested — n/a: a lint-time script with no page or access
- [ ] A login that should not have access is blocked server-side (hitting the URL directly fails) — n/a: no URL

## 5. Cross-cutting

- [ ] Nav entry correct (`src/app/NavLinks.tsx`) — appears for the right cards, no dead links — n/a: no nav change
- [ ] Manual updated (`src/lib/manual/en.ts`) and the topic reads correctly at `/manual` — n/a: no user-facing behaviour
- [ ] Translatable strings go through the translation path, checked at `/management/translations` — n/a: no app strings
- [ ] Mobile viewport (375px) — no overflow, controls reachable — n/a: no page
- [ ] Browser console clean — no errors or React warnings — n/a: no page
- [ ] Network clean — no unexpected 4xx/5xx on the feature's pages — n/a: no page; the check makes no network call

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked) — the 6 existing Worker-arm tests still pass (11 of 11 with the new ones), and the Worker-arm output is identical before and after
- [ ] Any shared file touched (`NavLinks.tsx`, `manual/en.ts`, shared libs) checked from a second, unrelated page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** (follow-ups go on the `backlog` branch instead)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`<date>-<slug>.md`)
- [x] `README.md` still accurate
- [ ] **Release notes.** Would a shelter user or an Admin notice? — n/a: a CI/lint check script; nobody sees anything appear, move or disappear
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** — the Pi's job list was read over `ssh lanna-pi-mesh`; "would have caught the mirror" was run against the two historical files

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: nothing deployed; a repo check script
- [ ] Smoke-tested on `test.lannacare.org` — n/a: nothing deployed
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: compares schedule strings, derives no date
- [ ] **For a boundary or banding change, the assertions cover both edges of the band and both sides of the boundary** — n/a: no threshold or band
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages (`/`, `/adopt`, `/our-work`, `/donate`) re-checked after a cache purge or a 10-minute wait — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — n/a: nothing deployed
- [ ] `strip-baked-env: removed N env var(s) from the Worker bundle` seen in the deploy output — n/a: nothing deployed
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new env var

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh. — n/a: no migration
- [ ] Apply plan stated: which file, which project, and whether it runs before or after the deploy — n/a: no migration

### Rollback

- [x] Rollback position stated, **including what it does not cover**. — revert the PR; it touches only check scripts and a JSON list, nothing deployed or migrated

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The Pi's live backup crontab line lacks `--shared-drive-token`, which `setup.sh` now installs (found in passing) | deferred to backlog: for the planner to file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| — | nothing: no surface a person looks at | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (Sonnet 5.5)  Date: 2026-12-01

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person. **If the list is empty, whoever filled the plan may tick this**

Manual verification by: n/a: a lint-time check script, nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the next release's pre-deploy pass

Result: pass

Release manager acknowledgement: pending: next release
