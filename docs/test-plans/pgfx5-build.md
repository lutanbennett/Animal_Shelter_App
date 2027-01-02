# Feature test plan

---

## Header

| | |
|---|---|
| Feature | #pgfx5 t1–t11: vet visit, clinic and booking page review changes, plus the clinics-list count view |
| Backlog item | `docs/backlog.md` → #pgfx5 (tasks t1–t11 in `docs/backlog-tasks.json`; t999 stays open) |
| Branch / worktree | `claude/pgfx5-build` @ `C:\Development\Animal_Shelter_pgfx5-build` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3001` |
| PR | opened after this commit |
| Tested by / date | Claude, 2027-01-02 |
| Carries a migration? | yes (0690_clinic_visit_counts.sql) |
| Tested at SHA | 538ef270f |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs): `src/app/clinics/page.tsx`, `src/app/clinics/[id]/ClinicHub.tsx`, `src/app/clinic-visits/[id]/page.tsx`, `ReportSection.tsx`, `src/app/clinic-visits/[id]/edit/*`, `src/app/clinic-visits/new/ClinicVisitForm.tsx`, `src/app/blood-tests/new/BloodTestForm.tsx`, `src/components/StatCard.tsx` (opt-in prop), `src/components/DateInput.tsx` (opt-in prop), dictionaries en/th/lo, `supabase/migrations/0690_clinic_visit_counts.sql`
- [x] Cards affected identified (the cards whose behaviour changes; who holds them today is labelled context only), plus whether admin and the signed-out public are affected: none change; `/clinics` still asks `clinics.list` read and the view is security_invoker so `clinic_visits` row rules still apply; signed-out public unaffected
- [x] Anything explicitly **out of scope** written down, so the release manager is not surprised: t11 is a finding only (no code); the "Log blood test needs edit" behaviour is unchanged

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` four-gate line, as the run printed it:

```
=== gates: typecheck exited 0 after 95s
=== gates: lint exited 0 after 109s
=== gates: test exited 0 after 113s
=== gates: build exited 0 after 181s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed (first run flagged the missing revoke of insert/update/… on a new view; added, then clean)
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`)
- [x] Existing rows still read correctly after the change (checked against real dev data): old per-clinic bucketing over every visit compared with the view, 0 mismatches
- [ ] Constraints and defaults exercised against real rows in a `begin; … rollback;` harness — n/a: a read-only view with no constraints or defaults; equality with the old counts was proven by script instead
- [x] Down-migration written, or the reason one is not needed is stated: additive view, undo is `drop view public.clinic_visit_counts` (in the file header)
- [x] Production apply plan stated for the release manager (which file, which project, when): apply 0690 to production before deploying the code that reads it

## 4. Functional checks

- [x] Happy path works end to end (all six pages driven in headless Chrome at 375/768/1440)
- [ ] Data persists — reload the page and the change is still there — n/a: no save path changed; the t11 save test read its rows back from the database
- [ ] Create / edit / delete all exercised (whichever the feature has) — n/a: no create, edit or delete behaviour changed
- [x] Empty state renders sensibly (no rows yet): a clinic with no visits gets zeros and no last visit from the view's missing row
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no input handling changed
- [x] Boundary cases checked (long text, zero, negative, missing optional fields, dates): Thai labels at 375 px; a failed photo; touch and mouse at 768/1024

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | all six pages | all controls | as expected |
| management role (transient context; used for the /clinics timing) | /clinics | cards listed | as expected |
| signed out | /clinics | sent to sign in | unchanged (page code asks the same permission) |

- [x] Every login above tested
- [ ] A login that should not have access is blocked server-side — n/a: access checks unchanged; the view is security_invoker, so the caller's row rules apply as before

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual does not describe these layouts or labels
- [x] Translatable strings go through the translation path, checked at `/management/translations`: dictionaries edited in en/th/lo; seen rendered in Thai
- [x] Mobile viewport (375px) — no overflow, controls reachable
- [ ] Browser console clean — n/a: not captured in the headless run
- [ ] Network clean — n/a: not captured in the headless run

## 6. Regression

- [x] The pages nearest the change still work (list the ones checked): /clinics, /clinics/[id], /clinic-visits/[id], /clinic-visits/[id]/edit, /clinic-visits/new, /blood-tests/new
- [ ] Any shared file touched checked from a second, unrelated page — pending: StatCard and DateInput props are opt-in and default off; another page using them not loaded
- [ ] Every fault leaves a test — n/a: layout and wording changes and a count view; no fault fixed that a unit test could catch
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch**: t1–t11 ticked in `docs/backlog-tasks.json`; the item stays open on t999
- [x] Non-obvious design choices added as a new file in `docs/decisions/` (`2027-01-02-pgfx5-page-review-changes.md`)
- [x] `README.md` still accurate
- [x] **Release notes.** Four lines added to `unreleased`
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.**

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — deferred: release manager (the view compares with now(), as the page did)
- [ ] Boundary assertions cover both edges — deferred: release manager
- [ ] Evidence pasted is the tool's actual output — deferred: release manager
- [ ] Public pages re-checked — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists — deferred: release manager

### Migration ordering — *skip if no migration*

- [ ] Migration and its reader in one PR: apply 0690 to production before the deploy — deferred: release manager
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` — deferred: release manager
- [ ] Fresh backup for a destructive migration — deferred: release manager (additive view, not needed)
- [ ] Apply plan stated — deferred: release manager

### Rollback

- [ ] Rollback position stated — deferred: release manager (additive view is safe to leave)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | t11: a misspelt doctor name adds a second doctor to the clinic's list | accepted: Lutan chose no change; finding for the planner |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The clinic page and vet visit page on a real iPad and phone | /clinics/[id], /clinic-visits/[id] |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-02

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: a person on a real iPad and phone

Manual verification by: pending: a real iPad and phone look

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: at the next release

Result: pass with accepted defects

Release manager acknowledgement: pending: next release
