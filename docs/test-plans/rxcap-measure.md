# Feature test plan — rxcap-measure

## Header

| | |
|---|---|
| Feature | Measurement of how readable prescriptions are in the doctor reports we hold (docs only) |
| Backlog item | `docs/backlog.md` → **CAPTURE A PRESCRIPTION FROM THE TWO DOCUMENTS A VISIT PRODUCES** (`#rxcap` t1 ticked, item stays open) |
| Branch / worktree | `claude/rxcap-measure` @ `C:\Development\Animal_Shelter_rxcap-measure` |
| Dev server | not started — no UI surface |
| PR | see PR |
| Tested by / date | Claude / 2026-12-16 |
| Carries a migration? | no |
| Tested at SHA | c47afcdba |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — a written measurement of the four reports' prescription blocks; designs nothing
- [x] Files/areas touched listed — `docs/decisions/2026-12-15-prescription-readability.md`, `docs/backlog.md`, `docs/backlog-tasks.json`, this plan
- [ ] Cards affected identified — n/a: no code or access change, docs only
- [x] Anything explicitly **out of scope** written down — any design, any model run, the photographed-report reading (no such report exists; filed as t3)

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — n/a: not run at this commit; the branch is docs only and `main` is merged by the finishing sequence
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — docs-only diff, every gate skipped by the script itself; its output as printed:

```
=== gates: typecheck SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: lint SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: test SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
=== gates: build SKIPPED — only documents changed (CI's check job skips a docs-only diff too) (--all forces it)
gates: typecheck=skipped lint=skipped test=skipped build=skipped
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface, docs only
- [ ] Data persists — n/a: no UI surface, docs only
- [ ] Create / edit / delete all exercised — n/a: no UI surface, docs only
- [ ] Empty state renders sensibly — n/a: no UI surface, docs only
- [ ] Invalid input is rejected with a readable message — n/a: no UI surface, docs only
- [ ] Boundary cases checked — n/a: no UI surface, docs only

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | nothing changed | n/a | n/a |
| signed out | nothing changed | n/a | n/a |

- [ ] Every login above tested — n/a: no access surface changed
- [ ] A login that should not have access is blocked server-side — n/a: no access surface changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings — n/a: no UI surface
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [ ] The pages nearest the change still work — n/a: no code touched
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared code file touched
- [ ] Nothing merged from `main` during `sync` was broken by this branch — n/a: docs only, nothing to break

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch — t1 ticked in `docs/backlog-tasks.json`, status note on the item; the item stays open for t2 and t3
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-15-prescription-readability.md`
- [ ] `README.md` still accurate — n/a: nothing it describes changed
- [ ] **Release notes.** n/a: a measurement written to docs, nobody using the app would notice
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** The two placeholder files were read byte for byte (70 and 80 bytes); the Rx lines were counted from rendered copies of the two reports

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — deferred: release manager
- [ ] Boundary or banding assertions — deferred: release manager
- [ ] Evidence pasted into this plan is the tool's actual output, unedited — deferred: release manager
- [ ] Public pages re-checked — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — deferred: release manager

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code that reads it? — deferred: release manager
- [ ] `apply-migrations --env production --dry-run` — deferred: release manager
- [ ] Destructive migration backup — deferred: release manager
- [ ] Apply plan stated — deferred: release manager

### Rollback

- [ ] Rollback position stated — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | info | `#rxcap` t1's corpus count was four; two are empty placeholders | fixed in the item and decision file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-16

### Manual verification

- [x] The manual list above is empty — n/a: nothing for a person to look at

Manual verification by: n/a: docs only, nothing to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: pasted when the PR is opened
- [ ] Handed to the production release manager — pending: release manager reads it before deploy

Result: pass

Release manager acknowledgement: pending: release manager
