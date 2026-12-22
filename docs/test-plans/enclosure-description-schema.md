# Feature test plan — enclosure-description-schema

## Header

| | |
|---|---|
| Feature | Schema half of the enclosure description: `enclosures.description`, the bracketed / dash part of a name copied into it |
| Backlog item | #encsn t3 (ticked; t4 and t5 stay open) |
| Branch / worktree | `claude/enclosure-description-schema` @ `C:\Development\Animal_Shelter_enclosure-description-schema` |
| Dev server | not started — no UI surface in this PR |
| PR | see PR |
| Tested by / date | Claude / 2026-12-22 |
| Carries a migration? | yes — `0606_enclosure_description.sql` |
| Tested at SHA | `dc8a7bb84` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — a description column on enclosures with existing bracketed names copied into it; the Thai twin rides in `labels` (0600 retired `_th` columns), see the decision file
- [x] Files/areas touched listed — `supabase/migrations/0606_enclosure_description.sql`, `docs/backlog-tasks.json`, `docs/decisions/2026-12-22-enclosure-description.md`, this plan
- [x] Roles affected identified — none: nothing reads the column yet
- [x] Anything explicitly **out of scope** written down — showing the description (t4), the tag print filter (t5), shortening any name (Drive folder paths)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged before the PR
- [x] `node scripts/gates.mjs` — four exit codes pasted in the PR body
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` — `check-migration-numbers`: ok, 0606 against 0605
- [x] `apply-migrations.mjs --status` reviewed before applying — 606 applied, 0 pending, nothing drifted by this change
- [x] `--dry-run` reviewed — `dry-run 0606 … ok`
- [x] Applied to dev (`qxkmhwybjggxvsfxsxbd`) — `applying 0606_enclosure_description.sql … ok`
- [x] File is re-runnable — `add column if not exists`, and the updates only fill a null description
- [x] Existing rows still read correctly — read back on dev: 8 rows got a description, 84 stayed null, `name` untouched (rows in the PR)
- [x] Constraints and defaults exercised — no constraint or default added; the column is nullable text
- [x] Down-migration — not needed: additive; undo is `drop column description`
- [x] Production apply plan — with the next release; `-- consumer: none`

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface, no code reads the column yet
- [ ] Data persists — n/a: no UI surface; persistence read back from dev
- [ ] Create / edit / delete all exercised — n/a: no UI surface
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected — n/a: no input
- [ ] Boundary cases checked — n/a: no UI surface

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| any | enclosures | unchanged | n/a — no policy or grant changed; table-level grants cover a new column |

- [ ] Every role above tested — n/a: no policy or grant changed
- [ ] A role that should not have access is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings go through the translation path — n/a: no strings; registering the field is t4's
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — the build gate compiles every reader of enclosures; no view was changed
- [ ] Any shared file touched checked from a second page — n/a: no shared app file touched
- [x] Nothing merged from main during sync was broken by this branch

## 7. Documentation

- [x] Backlog task ticked in `docs/backlog-tasks.json` — t3 done, t4's blockedBy removed
- [x] Non-obvious design choices in a decision file — `2026-12-22-enclosure-description.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: no screen shows the column yet
- [x] Commit messages say why, not just what
- [x] **Claims were measured, not reasoned** — the dev rows were read back after applying

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of main at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: no dates
- [ ] **Boundary or banding change** — n/a: none
- [ ] **Evidence pasted is the tool's actual output** — n/a: nothing deployed by this PR
- [ ] Public pages re-checked after a cache purge — n/a: no public view changed

### Deploy safety

- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering

- [x] Does this PR contain both a migration and code that reads it? — no; `-- consumer: none`
- [ ] Production dry-run clean — deferred: release manager
- [ ] Production backup for a destructive migration — n/a: additive only
- [x] Apply plan stated — with the next release

### Rollback

- [x] Rollback position stated — older code ignores the column

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | info | The brief says nine names split and a `description_th` column; dev holds eight matches and `_th` columns were dropped in 0600 | accepted — see decision file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — no UI surface | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-22

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: no UI surface, no code reads the column yet

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
