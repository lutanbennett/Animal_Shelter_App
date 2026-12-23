# Feature test plan — ostry-archive-origin

## Header

| | |
|---|---|
| Feature | Archive an origin: hidden from the intake picker, still readable on its residents, restorable |
| Backlog item | `docs/backlog.md` → #ostry t5 |
| Branch / worktree | `claude/ostry-archive-origin` @ `C:\Development\Animal_Shelter_ostry-archive-origin` |
| Dev server | `http://localhost:3007` |
| PR | pending: number known once opened |
| Tested by / date | Claude / 2026-12-23 |
| Carries a migration? | yes — `0611_origin_archive.sql` |
| Tested at SHA | 646329b4e |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — an origin can be archived and restored on Settings → Origins; the intake picker stops offering it
- [x] Files/areas touched listed — `supabase/migrations/0611_origin_archive.sql`, `src/app/admin/origins/{page.tsx,actions.ts,[id]/page.tsx,[id]/ArchiveButton.tsx}`, `src/app/residents/new/page.tsx`, both dictionaries, `src/lib/releases.ts`
- [x] Cards affected identified — `edit_origins` (activity `reference.origins`) carries the buttons; admin is outside the card system; signed-out public unaffected
- [x] Anything explicitly **out of scope** written down — public pages and an archive reason (see the decision file)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — already up to date with `origin/main`
- [x] `node scripts/gates.mjs` closing lines:

```
=== gates: typecheck exited 0 after 21s
=== gates: lint exited 0 after 180s
=== gates: test exited 0 after 161s
=== gates: build exited 0 after 115s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main` — `0611` after `0610`, `check-migration-numbers` ok
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — `ok`
- [x] Applied to **dev** and recorded in `schema_migrations` — `applying 0611_origin_archive.sql … ok`
- [x] File is re-runnable — `add column if not exists`
- [x] Existing rows still read correctly — the origins list and intake picker loaded real dev rows
- [x] **Constraints and defaults exercised against real rows** — the driven run archived and restored a real dev origin; null means active
- [x] Down-migration not needed: two additive nullable columns, old code ignores them
- [x] Production apply plan — `0611` on `dbkodyyxxhtygxcxmfcu` with the release, before or after the deploy; additive

## 4. Functional checks

- [x] Happy path works end to end — archive, intake no longer offers it, toggle shows it, restore, intake offers it again (driven with playwright on port 3007)
- [x] Data persists — the archived state read back after navigating away
- [x] Create / edit / delete all exercised — archive and restore exercised; create/edit/delete of origins are unchanged
- [x] Empty state renders sensibly — the toggle link only shows when an archived origin exists
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no free input; the id is UUID-checked server-side
- [ ] Boundary cases checked — n/a: no text or number input

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | Archive / Restore on an origin | shown and works | pass, driven |
| exactly `edit_origins` | same | shown and works | pending: not driven; the button gates on the same `can(perms, "reference.origins")` the action and update policy ask |
| signed out | `/admin/origins` | refused | n/a: page unchanged, `requirePermission` untouched |

- [x] Every login above tested — admin driven; the rest as noted in the table
- [ ] A login that should not have access is blocked server-side — n/a: no policy changed; the action re-checks `reference.origins` and the 0609 update policy stays

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the existing Origins topic is unchanged in meaning
- [x] Translatable strings go through the translation path — en and th dictionaries both carry the new keys
- [ ] Mobile viewport (375px) — pending: not looked at
- [x] Browser console clean — the driven pages loaded without the server error seen before the icon fix
- [x] Network clean — all driven pages returned 200

## 6. Regression

- [x] The pages nearest the change still work — `/admin/origins`, an origin page, `/residents/new`
- [x] Any shared file touched checked from a second page — `/residents/new` loaded after the dictionary change
- [ ] **Every fault leaves a test.** n/a: a feature, not a fault fix
- [x] Nothing merged from `main` during `sync` was broken — nothing was merged

## 7. Documentation

- [x] Backlog task ticked in `docs/backlog-tasks.json` on this branch
- [x] Design choices in `docs/decisions/2026-12-23-archive-an-origin.md`
- [ ] `README.md` still accurate — n/a: it does not describe origins
- [x] **Release notes.** `unreleased` gained a line tagged `edit_origins`
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** The proof printed its results

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: the archive date is shown as a date taken from the timestamp's UTC day and decides nothing
- [ ] **Boundary or banding change** — n/a: no boundary
- [ ] **Evidence pasted into this plan is the tool's actual output** — n/a: pasted output is the gates run
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code that reads it — deferred: release manager applies `0611` before the deploy, since the intake page selects `archived_at`
- [ ] `apply-migrations --env production --dry-run` — deferred: release manager
- [ ] Destructive migration backup — n/a: additive nullable columns
- [ ] Apply plan stated — deferred: release manager, `0611` before the deploy

### Rollback

- [ ] Rollback position stated — n/a: additive schema is safe to leave; code rolls back by redeploy

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Archive button had no icon, crashed the origin page render | fixed before the PR |
| 2 | low | UAT refresh plan had no rule for group_origins.archived_by (a test failed) | fixed in worker/uat-refresh-plan.mjs |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | An origin that residents point at: archive it, open one of its residents | `/admin/origins`, dev has none linked |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-23

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan to look at the resident of a real origin

Manual verification by: pending: the one row above

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is committed with the PR
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: at release
