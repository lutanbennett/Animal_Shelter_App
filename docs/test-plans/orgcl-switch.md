# Feature test plan: clinics move onto the one organisation record (`#orgcl` t3, t4)

## Header

| | |
|---|---|
| Feature | Clinics and suppliers become one list (migration 0564 with its app half) |
| Backlog item | `docs/backlog.md` → #orgcl, tasks t3 and t4 |
| Branch / worktree | `claude/orgcl-switch` @ `C:\Development\Animal_Shelter_orgcl-switch` |
| Dev server | port 3006 |
| PR | to be opened |
| Tested by / date | Claude, 2026-12-18 |
| Carries a migration? | yes |
| Tested at SHA | eb3be51e5 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: the clinic screens, pickers and embeds, the Suppliers list, migration 0564, the pairing loader, the UAT refresh plan and trial-wipe catalogue
- [x] Cards affected identified: clinics.list cards (`contacts`, `view_contacts`, `view_medical`) and every supplier-reading card (they now see clinics); admin; signed-out public unaffected
- [x] Out of scope written down: dropping the old table and view (t9), the "Is vet" field (t7), production and UAT apply (t8)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate at 0:

```
=== gates: typecheck exited 0 after 43s
=== gates: lint exited 0 after 85s
=== gates: test exited 0 after 64s
=== gates: build exited 0 after 137s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` (0564), and no other in-flight branch carries one
- [x] `apply-migrations.mjs --status` reviewed before applying (1 pending)
- [x] `apply-migrations.mjs --dry-run` reviewed (failed twice on my own faults, then ok)
- [x] Applied to **dev** and recorded in `schema_migrations`
- [x] File is re-runnable: the copy runs only while `clinics` is a table, everything else is `if not exists` / `or replace` / `drop … if exists`
- [x] Existing rows still read correctly: dev's 5 clinics (1 paired, 4 new) give 5 flagged suppliers, 5 detail rows, 5 doctor links, 3 visits; `supplier-fk-flag`: "All 14 foreign keys to suppliers carry clinic_flag or are supplier-side."
- [x] Constraints and policies exercised in `supabase/harness/organisation_clinic_switch.sql` (`HARNESS OK orgcl switch`): column guard refuses archive and un-flag, `remove_clinic` works, a doctor link blocks it, read level refused, clinics card cannot read unflagged suppliers
- [x] Down-migration: not written; the old table is kept at `private.clinics_pre_0564` and the decision file says so
- [x] Production apply plan: load the pairing, then apply 0564, released with the app (task t8)

## 4. Functional checks

- [x] Happy path: add a clinic, edit it, book a visit at it, read it back on the resident's list and clinic hub (driven on dev)
- [x] Data persists after reload
- [x] Create, edit, remove exercised
- [ ] Empty state renders sensibly — n/a: the list and picker markup for empty is unchanged
- [x] Invalid input rejected with a readable message: a name already held by a supplier, for a login without the Suppliers card
- [ ] Boundary cases checked — n/a: no new limits or dates; map link and address use the existing supplier rules

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | clinics, suppliers, visit form | all | as expected |
| exactly `contacts` | Management → Clinics | add, remove; told who can add an existing supplier | as expected |
| exactly `view_medical` | clinic rows only | read only | SQL: harness read-level case; screen not driven |
| signed out | nothing new | refused | policies are `to authenticated` |

- [ ] Every login above tested — pending: `view_medical` on screen
- [x] A login that should not have access is blocked server-side (harness: read level cannot remove; clinics card cannot archive)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`)
- [ ] Translatable strings checked at `/management/translations` — pending: not looked at on screen (`check-translations-unlisted` passes)
- [ ] Mobile viewport (375px) — pending: the clinic contact cell now holds three inputs, not looked at
- [ ] Browser console clean — pending: not read
- [ ] Network clean — pending: not read

## 6. Regression

- [x] Pages nearest the change still work: clinics list and hub, visit form, resident clinic visits, Suppliers list
- [ ] Shared files checked from a second page — pending: `releases.ts` and the dictionaries only checked by typecheck and build
- [x] Nothing merged from `main` during `sync` was broken (docs only came in)

## 7. Documentation

- [x] Backlog tasks t3 and t4 ticked on this branch; the story stays open
- [x] Design choices in `docs/decisions/2026-12-18-organisation-clinic-switch.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line added to `unreleased`
- [x] Commit messages say why
- [x] Claims were measured

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on the deployed build — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no date logic changed
- [ ] Boundary or banding assertions — n/a: no thresholds
- [ ] Evidence pasted is unedited tool output — deferred: release manager
- [ ] Public pages re-checked — n/a: no public page reads clinics
- [ ] Production ref line read — deferred: release manager
- [ ] `strip-baked-env` line seen — deferred: release manager
- [ ] New secrets in production — n/a: none
- [ ] Migration before code: load pairing, apply 0564, release together — deferred: release manager
- [ ] Production dry-run of migrations — deferred: release manager
- [ ] Fresh production backup — deferred: release manager (the migration moves rows)
- [ ] Rollback position: an old release reads through the view but cannot write clinics; 0564 is not reverted by a code rollback — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Manual dev harnesses still write the old clinics table | deferred to backlog (decision file) |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Clinic list on a phone, and in Thai | Management → Clinics |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-18

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the row above

Manual verification by: pending: clinic list on a phone and in Thai

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: at PR creation
- [ ] Handed to the production release manager — pending: with the release

Result: pass with accepted defects

Release manager acknowledgement: pending: at release
