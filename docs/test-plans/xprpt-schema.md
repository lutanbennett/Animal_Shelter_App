# Feature test plan — xprpt-schema

## Header

| | |
|---|---|
| Feature | Schema half of the report explorer: allowlisted totals and drill functions, saved views table |
| Backlog item | `docs/backlog.md` → #xprpt (t1 ticked, item stays open) |
| Branch / worktree | `claude/xprpt-schema` @ `C:\Development\Animal_Shelter_xprpt-schema` |
| Dev server | not started — no UI surface in this PR |
| PR | see PR |
| Tested by / date | Claude / 2026-12-24 |
| Carries a migration? | yes — `0618_report_explorer_schema.sql` |
| Tested at SHA | `06a856cdd` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — t1: functions, allowlists, saved views, isolation tests
- [x] Files/areas touched listed — migration 0618, `supabase/harness/report_explorer.sql`, registry declarations, backlog-tasks, decision file, this plan
- [x] Roles affected identified — none today; nothing reads the functions or the table yet
- [x] Anything explicitly **out of scope** written down — the page, drawer, view UI and shelter-wide card (t2-t4)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — see PR body
- [x] `node scripts/gates.mjs` — result pasted in the PR body
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` — `check-migration-numbers.mjs` ok, 0618 after 0617
- [x] `apply-migrations.mjs --status` reviewed before applying — 618 applied, 1 pending
- [x] `--dry-run` reviewed — ok
- [x] Applied to **dev** and recorded — `applying 0618 … ok`
- [x] File is re-runnable — create or replace, drop policy if exists, if not exists
- [x] Existing rows still read correctly — additive; no existing object changed
- [x] Constraints and defaults exercised in a `begin … rollback` harness — `report_explorer.sql`: HARNESS OK
- [x] Down-migration written — in the file's header comment
- [x] Production apply plan stated — with the next release; `-- consumer: none`

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface; exercised in the harness
- [ ] Data persists — n/a: no UI surface; saved view insert exercised in the harness
- [ ] Create / edit / delete all exercised — n/a: no UI surface; insert and cross-shelter update exercised in the harness
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected with a readable message — n/a: no UI; six unknown names refused with 22023 in the harness
- [ ] Boundary cases checked — n/a: no UI surface; limit capped at 200 in the function, not pressed

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| any login holding resident.record | residents totals | own shelter only | harness: A sees 2, not B's |
| login without the subject's card | that subject | 42501 | harness: expenses, clinic visits, and B refused |
| signed out | nothing | refused | harness: anon refused |

- [ ] Every role above tested — n/a: card-keyed, proved in the harness with a one-card login, not per role
- [ ] A role that should not have access is blocked server-side — n/a: covered by the matrix rows above, harness only

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — nothing existing changed; build gate in the PR body
- [ ] Any shared file touched checked from a second page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates ran after sync

## 7. Documentation

- [x] Backlog item ticked — t1 ticked in `docs/backlog-tasks.json`; item stays open for t2-t5
- [x] Non-obvious design choices in `docs/decisions/` — `2026-12-24-report-explorer-schema.md`
- [x] `README.md` still accurate — it lists no functions
- [ ] **Release notes.** — n/a: no screen shows this yet
- [x] Commit messages say why, not just what
- [x] **Claims were measured, not reasoned** — harness run on dev; hard-coded-security check run

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded and tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: dates use Asia/Bangkok but are not exercised by a UI; arrivals use a plain date
- [ ] **Boundary or banding change** — n/a: no threshold
- [ ] **Evidence pasted is the tool's actual output** — n/a: no deploy output pasted
- [ ] Public pages re-checked after a cache purge — n/a: public site reads none of this

### Deploy safety

- [ ] `deploy: production → Supabase project` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering

- [x] **Both a migration and code that reads it?** — no; `-- consumer: none`
- [ ] `--env production --dry-run` clean — deferred: release manager
- [ ] Production backup for destructive migration — n/a: additive only
- [x] Apply plan stated — with the next release, before t2 deploys

### Rollback

- [x] Rollback position stated — nothing reads it; the down statements are in the migration header

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | info | First harness run used claims with no role key, which made the caller trusted and showed other shelters' rows | fixed in the harness; recorded in the decision file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — no UI surface | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-24

### Manual verification

- [x] The manual list above is empty — empty: no UI surface

Manual verification by: n/a: no UI surface, nothing reads these functions yet

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
