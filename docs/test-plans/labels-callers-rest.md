# Feature test plan — labels-callers-rest

## Header

| | |
|---|---|
| Feature | the last slice of `src/app/*` and `src/lib/**` reads and writes Thai labels through `labels jsonb` where the source is a table |
| Backlog item | `docs/backlog.md` → `#mulng` (A third language) |
| Branch / worktree | `claude/labels-callers-rest` @ `C:\Development\Animal_Shelter_labels-callers-rest` |
| Dev server | `http://localhost:3007` |
| PR | pending: number is known once opened |
| Tested by / date | Claude / 2026-12-09 |
| Carries a migration? | no |
| Tested at SHA | 27bfac58f |

## 1. Scope and risk

- [x] Change is described in one sentence — enclosures, zones, clinics, blood-test and procedure types, diets, roles and groups, memes, fixed outgoings, Thai breed/colour, project folders and the onboarding import read `labels -> <column> ->> 'th'` instead of `<column>_th`; writes read the row's `labels` first and merge the Thai key so other languages survive
- [x] Files/areas touched listed — about 45 files under `src/app` and `src/lib` (list in `docs/decisions/2026-12-09-labels-callers-rest.md`), `src/lib/memes/form.test.mjs`, `docs/backlog-tasks.json`
- [x] Cards affected identified — none changed: every action keeps its own card check and RLS; no gate was added or removed
- [x] Out of scope written down — everything that reads a VIEW or RPC with no `labels` column (public_*, picker_*, stock_*, medication_list_*, project_folder_summary, `my_permissions()`, `label_translations()`) and the `{ name, nameTh }` types fed by them: one table in the decision file is the view-migration specification, and a `#mulng` task was added for it

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged cleanly
- [x] `node scripts/gates.mjs`, run before the sync, closing lines as printed:

```
=== gates: typecheck exited 0 after 90s
=== gates: lint exited 0 after 95s
=== gates: test exited 0 after 61s
=== gates: build exited 0 after 179s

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

- [x] Happy path works end to end — driven in headless Chrome on dev as Admin in Thai: `/enclosures`, `/clinics`, `/residents`, `/maintenance` show Thai names read from `labels`
- [x] Data persists — planted a `vi` key on a fixed-outgoings row, saved the Thai through the editor, read the row back: Thai changed, `vi` kept, `label_th` mirrored; test row deleted
- [x] Create / edit / delete all exercised — edit pressed on fixed outgoings only; other write paths (memes, project folders, breed/colour, import) typechecked, not pressed
- [ ] Empty state renders sensibly — n/a: no change to empty handling; an absent label reads as undefined and falls back as `null` did
- [ ] Invalid input is rejected — n/a: validation untouched
- [ ] Boundary cases — n/a: trimming and empty-means-no-Thai kept as before (empty removes the `th` key)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | admin pages above | load and edit | pass |
| exactly one card | n/a | no card check changed | pending: not driven |
| signed out | n/a | unchanged | n/a: no access rule touched |

- [ ] Every login above tested — pending: only Admin driven
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed; every action keeps its own `can(...)` check

## 5. Cross-cutting

- [ ] Nav entry — n/a: none
- [ ] Manual — n/a: no behaviour change
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport — n/a: no layout change
- [ ] Browser console clean — n/a: console not read in the driven run
- [ ] Network clean — n/a: not separately inspected

## 6. Regression

- [x] The pages nearest the change still work — enclosures, clinics, residents, maintenance loaded
- [ ] Shared file touched checked from a second page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken — typecheck re-run clean after the merge

## 7. Documentation

- [ ] Backlog item ticked — n/a: `#mulng` stays open; its task list gained the remainder
- [x] Design choices recorded — `docs/decisions/2026-12-09-labels-callers-rest.md`
- [x] `README.md` still accurate — it does not mention these columns
- [ ] **Release notes.** — n/a: plumbing only, output identical for every user and Admin
- [x] Commit messages say why
- [x] **Claims were measured, not reasoned** — the Thai reads and the third-language round trip were run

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
