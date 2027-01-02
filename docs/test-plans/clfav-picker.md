# Feature test plan

---

## Header

| | |
|---|---|
| Feature | Favourite clinics first in every clinic field, the star on Clinics, one Vet visits card |
| Backlog item | `docs/backlog.md` → #clfav (t1, t2), #vvdup (t1) |
| Branch / worktree | `claude/clfav-picker` @ `C:\Development\Animal_Shelter_clfav-picker` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3001` |
| PR | opened after this commit |
| Tested by / date | Claude, 2027-01-02 |
| Carries a migration? | no |
| Tested at SHA | e4ee92c35 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the four clinic selects become the favourites-first picker, Clinics gets the star, and the Appointments card leaves the Medical menu
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs): `src/components/SupplierPicker.tsx`, the four forms, `management/clinics` page and table, `src/lib/permissions/routes.ts`, `NavLinks.tsx`, `navigate-catalogue.ts`, both dictionaries, `manual/en.ts`, `releases.ts`
- [x] Cards affected identified: `book_clinic_visits` and `medical_triage` (the clinic fields), `suppliers` (the star), any card opening `medical.visits` read (the menu card); Admin sees all; signed-out public unaffected
- [x] Anything explicitly **out of scope** written down: the `/suppliers` hub entry (drawn once, left as it is), the stale per-clinic prose in the manual's Vet visits topic

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — four gates. The first run ended `test=1` (two tests: the Lao note and the registry placement test); both fixed in 3b0bc7a6b and the test gate alone re-run to 0, per the brief (re-run only the gate that failed):

```
=== gates: typecheck exited 0 after 16s
=== gates: lint exited 0 after 111s
=== gates: test exited 1 after 121s
=== gates: build exited 0 after 174s
gates: FAILED — test
gates: typecheck=0 lint=0 test=1 build=0

# test gate re-run alone after the fix (npm test, exit 0):
ℹ pass 2554
ℹ fail 0

# after the merge of origin/main (hand-resolved conflicts in backlog files and releases.ts), full run:
gates: FAILED — lint
gates: typecheck=0 lint=1 test=0 build=0
# lint fixed (pin /appointments, home-screen check) and re-run alone: npm run lint exited 0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] **Constraints and defaults exercised against real rows** — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: headless Chrome, booking, edit and triage forms: short list shows the favourite, Show more shows all nine, a clinic chosen by keyboard (arrows, Enter) fills the posted field
- [x] Data persists — reload the page and the change is still there: a star pressed on Clinics as Admin read back as pressed after reload
- [ ] Create / edit / delete all exercised — n/a: nothing saved by the pickers themselves; the forms' save paths are unchanged and post the same field names
- [x] Empty state renders sensibly: with no favourites the picker opens on the full list (existing SupplierPicker behaviour, unchanged)
- [x] Invalid input is rejected with a readable message, not a crash: triage's required clinic input is `:invalid` while empty and valid after a pick, so the browser refuses the post as the `<select>` did
- [ ] Boundary cases checked — n/a: no free text or numbers added; an archived clinic already on a visit stays listed through the page query, unchanged

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | booking, edit, triage, Clinics | favourites first; star on Clinics | as expected, 1440 and 375 |
| exactly `book_clinic_visits` | booking, edit | favourite read as this login | short list = the favourite, 1440 and 375 |
| exactly `medical_triage` | triage | favourite first, required works | as expected at 375 |
| exactly `contacts` | Clinics | no star | 0 stars |
| exactly `contacts`, `suppliers` | Clinics | star | 9 stars |
| signed out | none of these | unchanged | n/a: no route or guard changed |

- [x] Every login above tested
- [ ] A login that should not have access is blocked server-side — n/a: no guard changed; `setSupplierFavourite` still refuses without suppliers.directory at edit

## 5. Cross-cutting

- [x] Nav entry correct (`src/app/NavLinks.tsx`): a login holding only `view_medical` sees the sidebar line to `/upcoming-visits` labelled Vet visits; `/hub/medical` has one link to `/upcoming-visits` and none to `/appointments`; `/appointments` lands on `/upcoming-visits`
- [x] Manual updated (`src/lib/manual/en.ts`): chapter renamed Vet visits, path and lead sentence updated
- [ ] Translatable strings go through the translation path — n/a: no new strings; existing dictionary keys reused, one note removed
- [x] Mobile viewport (375px) — no horizontal overflow on booking, edit or triage with the picker open
- [ ] Browser console clean — n/a: not captured in the headless runs
- [ ] Network clean — n/a: not captured in the headless runs

## 6. Regression

- [x] The pages nearest the change still work: booking, edit, triage, Clinics, `/hub/medical`, `/hub/money`, `/upcoming-visits`
- [x] Any shared file touched checked from a second, unrelated page: `/hub/money` loaded (routes.ts), `/residents` sidebar loaded (NavLinks)
- [ ] **Every fault leaves a test.** — n/a: the change fixes no fault; it is a feature
- [x] Nothing merged from `main` during `sync` was broken by this branch (gates above ran after the sync)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch**
- [x] Non-obvious design choices added as a new file in `docs/decisions/`: `2027-01-02-clinic-favourites-picker.md`
- [x] `README.md` still accurate
- [x] **Release notes.** three lines in `unreleased`; the star note is tagged `cards: ["suppliers"]`
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** Every claim in the decision file was driven in headless Chrome

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing here derives a date
- [ ] **For a boundary or banding change** — n/a: no boundary or band
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** — deferred: release manager
- [ ] Public pages re-checked after a cache purge — n/a: no public page changed

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` — n/a: no migration
- [ ] For a **destructive or rewriting** migration only — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — n/a: screens only; a Pi redeploy of the previous SHA reverts it fully, nothing in the database changed

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| — | — | none | — |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The calendar confirmation list's clinic picker (dev had no events waiting to confirm, so it was not driven) | `/upcoming-visits`, when a calendar event needs confirming |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-02

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the calendar confirmation picker needs an event waiting

Manual verification by: pending: a person to check the calendar confirmation picker when an event next needs confirming

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: the PR opens after this commit
- [ ] Handed to the production release manager — pending: at the next release

Result: pass

Release manager acknowledgement: pending: next release
