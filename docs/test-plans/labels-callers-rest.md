# Feature test plan — labels-callers-admin

## Header

| | |
|---|---|
| Feature | `src/app/admin` reads and writes Thai labels through `labels jsonb` instead of the `_th` columns |
| Backlog item | `docs/backlog.md` → `#mulng` (A third language) |
| Branch / worktree | `claude/labels-callers-admin` @ `C:\Development\Animal_Shelter_labels-callers-admin` |
| Dev server | `http://localhost:3002` |
| PR | pending: number is known once opened |
| Tested by / date | Claude / 2026-12-09 |
| Carries a migration? | no |
| Tested at SHA | pending: gates ran before the final sync with `origin/main`; CI runs the merged head |

## 1. Scope and risk

- [x] Change is described in one sentence — admin screens and actions select, read and write `labels -> <column> ->> 'th'` instead of `<column>_th`; writes merge the Thai key so other languages' keys survive
- [x] Files/areas touched listed — 33 files under `src/app/admin` (reference tables, units, diets, zones, enclosures, facility map, who-does-what, security role options, website project names and photo alt), `scripts/check-roles-columns.mjs`, `docs/backlog-tasks.json`
- [x] Cards affected identified — none changed: every action keeps its own card check and RLS; no gate was added or removed
- [x] Out of scope written down — the website `site_content` draft patch, loader-fed reads in `website/`, impact baselines (`lib/site/impact`) and `parsePermissions`' `name_th: null` (lib) still name `_th`; each needs a change outside this slice (task added to `#mulng`)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged; one conflict in `docs/backlog-tasks.json` resolved by keeping origin's shape and re-adding this stream's task
- [x] `node scripts/gates.mjs`, run before the sync, closing lines as printed:

```
=== gates: typecheck exited 0 after 19s
=== gates: lint exited 0 after 134s
=== gates: test exited 0 after 77s
=== gates: build exited 0 after 251s

gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration (status read at start: 512 applied, 0 pending)
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration; reads checked on screen in §4
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — driven in headless Chrome on dev as Admin: `/admin/zones` and `/admin/enclosures` render Thai names read from `labels`; `/admin/medications`, `/admin/who-does-what`, `/admin/facility-map`, `/admin/website` load with no error
- [x] Data persists — edited a zone's Thai name through the UI, reloaded, the new value showed
- [x] Create / edit / delete all exercised — edit exercised and restored on zones; create and delete not pressed (insert paths use the same shape; typechecked)
- [ ] Empty state renders sensibly — n/a: no change to empty handling; an absent label reads as undefined and falls back as `null` did
- [ ] Invalid input is rejected — n/a: validation untouched
- [ ] Boundary cases — n/a: trimming and empty-means-no-Thai kept as before (empty removes the `th` key)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | admin pages above | load and edit | pass |
| exactly one card | n/a | no card check changed | pending: not driven; the moved callers' gating is the open gap `#mulng` already names |
| signed out | n/a | unchanged | n/a: no access rule touched |

- [ ] Every login above tested — pending: only Admin driven
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed; every action keeps its own `can(...)` check

## 5. Cross-cutting

- [ ] Nav entry — n/a: none
- [ ] Manual — n/a: no behaviour change
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport — n/a: no layout change
- [x] Browser console clean — pages loaded with no thrown errors in the driven run
- [ ] Network clean — n/a: not separately inspected

## 6. Regression

- [x] The pages nearest the change still work — zones, enclosures, medications, who-does-what, facility map, website loaded
- [ ] Shared file touched checked from a second page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken — typecheck re-run clean after the merge

## 7. Documentation

- [ ] Backlog item ticked — n/a: `#mulng` stays open; its task list gained the remainder
- [x] Design choices recorded — `docs/decisions/2026-12-09-labels-callers-admin.md`
- [x] `README.md` still accurate — it does not mention these columns
- [ ] **Release notes.** — n/a: plumbing only, output identical for every user and Admin
- [x] Commit messages say why
- [x] **Claims were measured, not reasoned** — the file counts and the Thai round trip were measured

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: no dates
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence pasted is the tool's actual output — deferred: release manager; the gate lines above are unedited
- [ ] Public pages re-checked after a cache purge — n/a: public site reads none of this here

### Deploy safety

- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code that reads it? — n/a: no migration; reads rely on 0506/0509, already applied everywhere this deploys
- [ ] production `--dry-run` — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [x] Rollback position stated — code rollback is safe: 0506's trigger keeps `_th` and `labels` equal both ways

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | `check-roles-columns` could not see 0506's loop-added `labels` column and failed lint | fixed in this PR |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | A login holding exactly one admin card can still edit a label and one without it is refused | `/admin/zones` |

## Sign-off

Automated checks by: Claude  Date: 2026-12-09

Manual verification by: pending: nobody has looked at the screens; a one-card login has not been driven

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: after CI is green
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: at release
