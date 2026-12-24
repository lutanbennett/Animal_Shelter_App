# Feature test plan — uatch-schema

## Header

| | |
|---|---|
| Feature | Schema half of #uatch: `product_admin_clear_uat_refresh_history()` |
| Backlog item | `docs/backlog.md` → #uatch (t1 ticked in `docs/backlog-tasks.json`; t2 the button remains) |
| Branch / worktree | `claude/uatch-schema` @ `C:\Development\Animal_Shelter_uatch-schema` |
| Dev server | not started — no UI surface in this PR |
| PR | pending: number known when opened |
| Tested by / date | Claude / 2026-12-24 |
| Carries a migration? | yes — `0621_uat_refresh_clear.sql` |
| Tested at SHA | `7c9debe65` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — one function that clears finished, failed and stopped refreshes, keeping live and newest
- [x] Files/areas touched listed — migration 0621, `supabase/harness/uat_refresh_clear.sql`, decision file, `docs/backlog-tasks.json`, this plan
- [x] Roles affected identified — none; no code calls the function yet; product administrators with aal2 only
- [x] Anything explicitly **out of scope** written down — the button (t2)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — run before the PR is opened
- [x] `node scripts/gates.mjs` ends with all four exit codes 0:

```
=== gates: build exited 0 after 457s

gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one — `check-migration-numbers.mjs` highest 0620; no other open PR adds a migration
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying — 621 applied, 1 pending
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — `ok`
- [x] Applied to **dev** and recorded in `schema_migrations` — `applying 0621_uat_refresh_clear.sql … ok`
- [x] File is re-runnable — `create or replace`
- [x] Existing rows still read correctly after the change — nothing existing is altered
- [x] **Constraints and defaults exercised against real rows** — `uat_refresh_clear.sql` harness: `HARNESS OK uatch clear` (rolled back)
- [x] Down-migration written, or the reason one is not needed is stated — header says drop the function
- [x] Production apply plan stated for the release manager — apply 0621 with the next release; `-- consumer: none`

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface, no code calls the function yet
- [ ] Data persists — n/a: no UI surface; deletion asserted in the harness
- [ ] Create / edit / delete all exercised — n/a: no UI surface; delete exercised in the harness
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no arguments
- [ ] Boundary cases checked — n/a: no UI; boundaries (only-newest, live-and-newest) are in the harness

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| product admin, aal2 | the function | allowed | pass — harness |
| product admin, aal1 | the function | refused | pass — harness |
| other login | the function | refused | pass — harness |
| signed out | the function | refused | n/a — execute not granted to anon |

- [ ] Every role above tested — n/a: see matrix; anon has no grant
- [ ] A role that should not have access is blocked server-side — n/a: covered by the matrix rows above, in the harness

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings go through the translation path — n/a: no strings
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — build gate; no app file touched
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates ran after sync

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` — t1 ticked in `docs/backlog-tasks.json`; the item stays open for t2
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-24-uat-refresh-clear.md`
- [x] `README.md` still accurate — does not list functions
- [ ] **Release notes.** — n/a: nobody would notice; no screen calls it yet
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned** — behaviour from the harness on dev

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: no dates derived
- [ ] **Boundary or banding change** — n/a: no threshold
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — deferred: release manager
- [ ] Public pages re-checked after a cache purge — n/a: public site not touched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** — no; `-- consumer: none`; t2 will read it
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists — n/a: additive function only
- [x] Apply plan stated — with the next release, before t2 deploys

### Rollback

- [x] Rollback position stated — nothing calls the function; drop it in a new migration if needed

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | info | none found | n/a |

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

- [x] The manual list above is empty, or every item in it was checked by a person — empty: no UI surface

Manual verification by: n/a: no UI surface, nothing calls the function yet

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
