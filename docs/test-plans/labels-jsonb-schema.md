# Feature test plan — labels-jsonb-schema

## Header

| | |
|---|---|
| Feature | `#mulng` migration 1: `labels jsonb` on 24 tables with a Thai twin, backfilled, kept equal to `_th` both ways |
| Backlog item | `docs/backlog.md` → `#mulng` (left open, reworded to what is left) |
| Branch / worktree | `claude/labels-jsonb-schema` @ `C:\Development\Animal_Shelter_labels-jsonb-schema` |
| Dev server | not started — no UI surface |
| PR | pending: number known when opened |
| Tested by / date | Claude / 2026-12-09 |
| Carries a migration? | yes — `0506_labels_jsonb.sql` |
| Tested at SHA | `0f12e5f0e` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — specification item 1 only: add, backfill and sync `labels`
- [x] Files/areas touched listed — `supabase/migrations/0506_labels_jsonb.sql`, `docs/backlog.md` (reword), `docs/decisions/2026-12-09-labels-jsonb-migration-1.md`, this plan
- [x] Cards affected identified — none: no policy, grant or card changed; no code reads `labels`. Admin and the signed-out public unaffected
- [x] Anything explicitly **out of scope** written down — migration 2 (`propose_label_th`, `label_drafts.text_th`, views), all of `src/`, the drop of `_th`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` already merged ("Already up to date")
- [x] `node scripts/gates.mjs` ends with the line below, exit codes read from the run:

```
=== gates: typecheck exited 0 after 172s
=== gates: lint exited 0 after 259s
=== gates: test exited 0 after 248s
=== gates: build exited 0 after 585s

gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main` — `check-migration-numbers.mjs`: ok, `0506` against highest `0505`
- [x] `--status` reviewed before applying — 506 applied, 1 pending, no drift
- [x] `--dry-run` reviewed — `ok`
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded — `applying 0506_labels_jsonb.sql … ok`; then 507 applied, 0 pending
- [x] File is re-runnable — `add column if not exists`, `create or replace`, `drop trigger if exists`, backfill only where `labels` has no value
- [x] Existing rows still read correctly — a column was added with a default; no existing column changed
- [x] Constraints and behaviour exercised against real rows in a rolled-back harness on dev: backfill zones 18/18, residents breed mismatches 0; `_th` write reaches `labels`; `labels` write reaches `_th` with the `vi` key kept; both in one statement gives `_th` winning; null `_th` clears the key
- [x] Down-migration reason stated — not needed: additive; the file header says how to undo
- [x] Production apply plan stated — `0506` with the next release; `-- consumer: none`, so any time

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface, no code reads `labels` yet
- [ ] Data persists — n/a: no UI surface; persistence asserted in §3's harness
- [ ] Create / edit / delete all exercised — n/a: no UI surface; writes exercised in §3's harness
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected with a readable message — n/a: no input path
- [ ] Boundary cases checked — n/a: boundaries (null, both written) are in §3

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| any card | the 24 tables | unchanged | n/a — no policy or grant changed; table-level grants already cover the new column |

- [ ] Every role above tested — n/a: no access rule changed
- [ ] A role that should not have access is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings go through the translation path — n/a: no strings
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — build gate compiles every reader of these tables; no column was removed or changed
- [ ] Any shared file touched checked from a second page — n/a: no app file touched
- [x] Nothing merged from `main` during `sync` was broken — nothing was merged

## 7. Documentation

- [x] Backlog item reworded, not ticked, with its `waiting:` tag re-stamped — it stays open on purpose; no other item is closed
- [x] Non-obvious design choices in `docs/decisions/2026-12-09-labels-jsonb-migration-1.md`
- [x] `README.md` still accurate — it does not list these columns
- [ ] **Release notes.** — n/a: nothing a shelter user can see changes; the columns are additive and nothing reads them yet
- [x] Commit messages say why
- [x] Claims were measured — the table list and grants from dev, behaviour from the harness

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing derives a date
- [ ] **Boundary or banding change** — n/a: no threshold
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — deferred: release manager, for deploy output
- [ ] Public pages re-checked after a cache purge — n/a: the public site reads none of this

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** — no; `-- consumer: none`; readers come with migration 2
- [ ] `apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] Destructive or rewriting migration backup — n/a: additive; the backfill rewrites only rows whose `_th` is set, with triggers off
- [x] Apply plan stated — `0506` on production with the next release

### Rollback

- [x] Rollback position stated — older code ignores `labels`; the trigger only mirrors `_th`, so code rollback needs nothing

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | none | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — no UI surface | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-09

### Manual verification

- [x] The manual list above is empty — empty: no UI surface

Manual verification by: n/a: no UI surface, no code reads these columns yet

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
