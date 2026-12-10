# Feature test plan — bills-import-file

## Header

| | |
|---|---|
| Feature | A converter from the shelter's receipts spreadsheet to the Bills import file, and an offline dry run |
| Backlog item | #bcats, #blimp (tasks ticked in `docs/backlog-tasks.json`) |
| Branch / worktree | `claude/bills-import-file` @ `C:\Development\Animal_Shelter_bills-import-file` |
| Dev server | not started — scripts only, no UI surface |
| PR | see PR |
| Tested by / date | Claude / 2026-12-11 |
| Carries a migration? | no |
| Tested at SHA | `c5ba7da29` |

## 1. Scope and risk

- [x] Change is described in one sentence — two scripts under `scripts/` (convert, dry run), a test file and a decision record; no app code
- [x] Files/areas touched listed — `scripts/bills-import-convert.mjs`, `scripts/bills-import-dryrun.mjs`, `scripts/bills-import-convert.test.mjs`, `docs/backlog-tasks.json`, `docs/decisions/2026-12-11-bills-import-file-conversion.md`
- [x] Roles affected identified — none: nothing in the app changed
- [x] Out of scope written down — `src/lib/bills/import.ts` untouched; no kinds added; nothing written to any database; the six properties are not named

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` — see the PR body for the four exit codes read from the output file
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised against real rows — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — the converter ran on their real file (1,134 rows in, 1,133 out) and the dry run accepted all 1,133 through the real `parseBillImport`; re-run gives the same output
- [ ] Data persists — n/a: writes no database, only files in `.local/`
- [ ] Create / edit / delete all exercised — n/a: no UI and no database
- [ ] Empty state renders sensibly — n/a: no UI surface
- [x] Invalid input is rejected with a readable message — an impossible day, a non-numeric amount and an unknown category are each reported in `.unplaced.csv`; covered in `bills-import-convert.test.mjs`
- [x] Boundary cases checked — month-only, year-only, "not legible", day-and-month-with-no-year, thousands commas, two properties on one street (tests, invented values)

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| any | nothing in the app | unchanged | n/a — no app code, policy or grant changed |

- [ ] Every role above tested — n/a: no access rule changed
- [ ] A role that should not have access is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — no app file changed; the build gate compiles the unchanged app
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates ran after the sync

## 7. Documentation

- [x] Backlog items ticked — #bcats and #blimp tasks in `docs/backlog-tasks.json`; the two items stay open for Lutan's four kinds and the upload
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-11-bills-import-file-conversion.md`
- [x] `README.md` still accurate — it does not describe these scripts
- [ ] **Release notes.** — n/a: no screen, text or behaviour a shelter user would notice changed
- [x] Commit messages say why, not just what
- [x] **Claims were measured, not reasoned** — counts come from running the converter and the dry run on the real file

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded and is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — n/a: scripts only, nothing deploys
- [ ] **Timezone-sensitive behaviour proved** — n/a: no date derived from the clock; dates are converted as written
- [ ] **Boundary or banding change** — n/a: no threshold or cutoff
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — n/a: no evidence pasted here; counts are in the PR body
- [ ] Public pages re-checked after a cache purge — n/a: public site untouched

### Deploy safety

- [ ] `deploy: production` line read — n/a: nothing deploys from this PR
- [ ] `strip-baked-env` seen — n/a: nothing deploys from this PR
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration
- [ ] `apply-migrations.mjs --env production --dry-run` — n/a: no migration

## Sign-off

Automated checks by: Claude  Date: 2026-12-11
Manual verification by: n/a: nothing a person can look at; scripts only

Result: pass
