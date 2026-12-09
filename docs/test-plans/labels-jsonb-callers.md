# Feature test plan — labels-jsonb-callers

## Header

| | |
|---|---|
| Feature | `#mulng` migration 2: the SQL label callers read and write `labels jsonb` |
| Backlog item | `docs/backlog.md` → `#mulng` (left open, reworded) |
| Branch / worktree | `claude/labels-jsonb-callers` @ `C:\Development\Animal_Shelter_labels-jsonb-callers` |
| Dev server | not started — no UI surface |
| PR | pending: number known when opened |
| Tested by / date | Claude / 2026-12-09 |
| Carries a migration? | yes — `0509_label_callers_read_labels.sql` |
| Tested at SHA | `767a3f3b3` |

## 1. Scope and risk

- [x] Change is described in one sentence — set/approve/propose_label_th, label_translations() and record_label_sources() now use `labels`; signatures unchanged
- [x] Files touched listed — `supabase/migrations/0509_*.sql`, `supabase/harness/labels_callers.sql`, `docs/backlog.md`, `docs/decisions/2026-12-09-labels-jsonb-migration-2.md`, this plan
- [x] Cards affected identified — none changed: same cards (`translations.view/manage/propose`) and refusal keys; admin and public unaffected
- [x] Out of scope written down — all of `src/` and `worker/`, the drop of `_th`, a draft per language

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main already merged
- [x] `node scripts/gates.mjs` closing lines:

```
=== gates: typecheck exited 0 after 177s
=== gates: lint exited 0 after 536s
=== gates: test exited 0 after 216s
=== gates: build exited 0 after 455s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number one above main's highest — check-migration-numbers: ok, 0509 against 0508
- [x] `--status` reviewed — 509 applied, 0 pending before
- [x] `--dry-run` reviewed — `0509_label_callers_read_labels.sql … ok`
- [x] Applied to dev — `applying 0509_label_callers_read_labels.sql … ok`
- [x] Re-runnable — create or replace, add column if not exists, drop trigger if exists
- [x] Existing rows still read correctly — label_translations() body run unscoped on dev: 1206 rows, 117 current
- [x] Rolled-back harness (`supabase/harness/labels_callers.sql`) on dev: labels write reaches _th and label_sources; _th write reaches labels; draft written as labels fills text_th and vice versa; publishing the draft text spends the draft; null clears. Result: HARNESS OK all 5 paths. It does not prove card gating or anon
- [x] Down-migration reason — not needed: header says how to restore the 0339/0397/0408/0366 bodies
- [x] Production apply plan — 0509 with the next release, after 0506; consumer files are unchanged

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface; signatures unchanged
- [ ] Data persists — n/a: asserted in the §3 harness
- [ ] Create / edit / delete all exercised — n/a: data paths in the §3 harness
- [ ] Empty state — n/a: no UI surface
- [ ] Invalid input rejected — n/a: refusals unchanged
- [ ] Boundary cases — n/a: null and both-written covered in §3

### Role access matrix

| Login | Can reach | Expected | Result |
|---|---|---|---|
| any | the five functions | unchanged | n/a — no card, grant or policy changed |

- [ ] Every login tested — n/a: no access rule changed
- [ ] Blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] Pages nearest the change — the translations screen reads label_translations(), whose columns are unchanged; build gate green
- [ ] Shared file loaded from a second page — n/a: no app file touched
- [x] Nothing merged from main broke — nothing merged

## 7. Documentation

- [x] Backlog item reworded, not ticked, tag re-stamped (date: added, since the date is today's)
- [x] Design choices in `docs/decisions/2026-12-09-labels-jsonb-migration-2.md`, incl. the source-language question
- [x] README.md still accurate
- [ ] **Release notes.** — n/a: nothing a shelter user or Admin can see changes
- [x] Commit messages say why
- [x] Claims measured — harness and live label_translations() run, not reasoned

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is main tip at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test.lannacare.org — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no dates derived
- [ ] Boundary or banding change — n/a: no threshold
- [ ] Evidence pasted is actual output — deferred: release manager
- [ ] Public pages re-checked — n/a: the public site reads none of this

### Deploy safety

- [ ] deploy line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none

### Migration ordering — *skip if no migration*

- [x] Migration and reading code together? — no code changes; callers unchanged
- [ ] Production dry-run — deferred: release manager
- [ ] Backup for destructive migration — n/a: no data rewritten beyond a label_drafts.labels backfill
- [x] Apply plan stated — 0509 after 0506

### Rollback

- [x] Rollback stated — restore old function bodies; _th stays equal, so older code is unaffected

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

- [x] Everything verifiable without human eyes was run, not assumed
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-09

### Manual verification

Manual verification by: n/a: no UI surface

Result: pass
