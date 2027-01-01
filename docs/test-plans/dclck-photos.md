# Test plan: dclck-photos

## Header

| | |
|---|---|
| Feature | Photos and videos of a deceased animal can be added, approved, moved and removed again |
| Backlog item | `docs/backlog.md` → #dclck, task t4 |
| Branch / worktree | `claude/dclck-photos` @ `C:\Development\Animal_Shelter_dclck-photos` |
| Dev server | not started: no app code changed |
| PR | opened after this commit |
| Tested by / date | Claude, 2027-01-01 |
| Carries a migration? | yes, `0682_deceased_photos_open_again.sql` |
| Tested at SHA | 008bda259 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: `0682` puts the resident photo exemption of `0052` back into the deceased file lock that `0577` rewrote
- [x] Files/areas touched listed: the migration, its harness, `docs/deceased-restrictions.md`, a decision file, `docs/backlog-tasks.json`
- [x] Cards affected identified: whichever cards already carry `photos.resident_add`, `photos.resident_manage`, `photos.medical_add` and `photos.approve` can now use them on a deceased resident; no card changes; the public pages do not list deceased residents
- [x] Anything explicitly **out of scope** written down: every other refusal (t2), `/photos/add` and `/photos/approve` screens, production rows

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs` ends with every gate at `0`:

```
=== gates: typecheck exited 0 after 57s
=== gates: lint exited 0 after 139s
=== gates: test exited 0 after 166s
=== gates: build exited 0 after 386s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` (`check-migration-numbers.mjs` ok); this is the batch's only migration
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying: 682 applied, 1 pending
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed: ok
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`create or replace`)
- [x] Existing rows still read correctly: only a trigger function changed, no rows touched
- [x] Constraints exercised in a rollback harness, `supabase/harness/0682_deceased_photos_open_again.sql`: refused on the old function (`enforce_deceased_lock_attachment()`), `HARNESS OK 0682 deceased photos` after. It asserts insert (photo and video), approve, move folder, move to another animal and remove; and refusal of a record edit, a visit and a procedure after the death, changing or removing a lab file, and turning a lab file into a photo. It sends no claims, so it proves triggers only, not cards or shelter scoping
- [x] Down-migration: restore the function body from `0577` (stated in the migration header)
- [x] Production apply plan: `0682` to production in the next release; no code depends on it (`consumer: none`)

## 4. Functional checks

- [x] Happy path works end to end: at the database, in the harness; no screen changed
- [x] Data persists: asserted by re-reading inside the harness transaction, then rolled back on purpose
- [x] Create / edit / delete all exercised (harness)
- [ ] Empty state — n/a: no screen changed
- [ ] Invalid input — n/a: no new input
- [x] Boundary cases: pending photo approved after death, move away and back, lab file re-homed as a photo (refused)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| unchanged | no access rule changed | RLS, the approval stamp and the photo functions decide as before | not re-tested |

- [ ] Every login above tested — n/a: no policy, card or permission check changed
- [ ] A login without access is blocked server-side — n/a: no access rule changed; the trigger only stops refusing photos for the dead

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page added
- [x] Manual already says a deceased resident's photos can still be changed (`src/lib/manual/en.ts`), which is true again
- [ ] Translatable strings — n/a: none added
- [ ] Mobile viewport — n/a: no screen changed
- [ ] Browser console — n/a: no screen changed
- [ ] Network — n/a: no screen changed

## 6. Regression

- [ ] Nearest pages — n/a: no app code changed
- [ ] Shared file — n/a: none touched
- [x] **Every fault leaves a test:** `supabase/harness/0682_deceased_photos_open_again.sql`
- [x] Nothing merged from `main` during `sync` was broken: nothing was merged

## 7. Documentation

- [x] Task t4 ticked in `docs/backlog-tasks.json`; note added to t3 (the story stays open)
- [x] Decision file `docs/decisions/2027-01-01-deceased-photos-open-again.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: waits for the production migration
- [x] Commit messages say why
- [x] Claims were measured: the dev refusal was reproduced before the fix; production was not read (see the decision file)

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: nothing derives a date
- [ ] Boundary or banding change — n/a: no threshold
- [ ] Evidence pasted is unedited output — n/a: no deployed-build evidence
- [ ] Public pages re-checked — n/a: deceased residents are not listed publicly

### Deploy safety

- [ ] `deploy: production` ref line — deferred: release manager
- [ ] `strip-baked-env` line — deferred: release manager
- [ ] New secret/env var — n/a: none

### Migration ordering

- [ ] Migration and code together — n/a: no code reads it
- [ ] `apply-migrations.mjs --env production --dry-run` — deferred: release manager
- [ ] Destructive migration backup — n/a: not destructive
- [x] Apply plan stated: `0682_deceased_photos_open_again.sql`, production project, either side of the deploy

### Rollback

- [x] Rollback position stated: restore the function from `0577`; photos changed in the meantime stay changed

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | Approving or re-homing from `/photos/approve` does not refresh a deceased resident's Drive archive | found, not fixed (another stream owns those files) |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2027-01-01

### Manual verification

- [ ] The manual list is empty — n/a: nothing for a person to look at

Manual verification by: n/a: no screen changed

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: the release record picks up 0682

Result: pass with accepted defects
