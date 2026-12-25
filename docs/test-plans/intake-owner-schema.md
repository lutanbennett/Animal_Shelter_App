# Feature test plan — intake-owner-schema

## Header

| | |
|---|---|
| Feature | `record_intake()` is owned by `rls_definer` again, so an intake sees only its own shelter |
| Backlog item | none — found by the tenancy lint during release `0.61.0` |
| Branch / worktree | `claude/intake-owner-schema` @ `C:\Development\Animal_Shelter_intake-owner-schema` |
| Dev server | not started — no screen changes |
| PR | opened from this branch |
| Tested by / date | Claude (release manager session) / 2026-12-25 |
| Carries a migration? | yes, `0638` |
| Tested at SHA | `fc9997be2` + this branch's commit |

## 1. Scope and risk

- [x] Change is described in one sentence — the function's owner is restored; its body and callers are unchanged
- [x] Files touched — the migration, its harness, one decision file, this plan
- [x] Cards affected — none; the function still asks `resident.register`
- [x] Out of scope — the pull request check that let `0634` through (decision file)

## 2. Automated gates

- [ ] `node scripts/gates.mjs` — n/a: no app code changed; CI runs all four on this commit
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`, and no open PR carries one
- [x] `--dry-run` reviewed on dev — ok
- [x] Applied to **dev** and recorded
- [x] File is re-runnable — setting the owner twice changes nothing
- [x] Exercised in a rolled-back harness, `supabase/harness/0638_record_intake_owner_harness.sql` — the owner is `rls_definer`; an intake naming another shelter's enclosure is refused; an ordinary one, with a new origin and a weight, still works and lands in its own shelter. It failed before the migration and passes after
- [x] `0634`'s own harness still passes — blank size and diet are accepted
- [x] `check-tenancy-catalogue.mjs --env test --strict --tenant-role rls_definer` — 0 flagged, from 1
- [x] Down-migration — n/a: the state before is the fault
- [x] Production apply plan — production and UAT straight after the merge, before any `0.61.0` build

## 4. Functional checks

- [x] An intake through the function works as a signed-in login — the two harnesses
- [ ] Role access matrix — n/a: the permission it asks is unchanged

## 5. Cross-cutting

- [ ] Nav, manual, translations, mobile, console, network — n/a: no screen

## 6. Regression

- [x] **Every fault leaves a test.** `supabase/harness/0638_record_intake_owner_harness.sql`

## 7. Documentation

- [ ] Backlog item ticked — n/a: no item
- [x] Decision file — `docs/decisions/2026-12-25-record-intake-owner.md`
- [ ] **Release notes.** — n/a: the fault never reached a released version, and nobody would notice the fix
- [x] Commit message says why, not just what

## 8. Pre-production gate

- [ ] Applied to production and UAT, and the lint reads 0 flagged on both — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | An intake could use another shelter's enclosure | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | nothing | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (release manager session)  Date: 2026-12-25

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: no screen, nothing to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above

Result: pass
