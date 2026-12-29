# Feature test plan

## Header

| | |
|---|---|
| Feature | The list of attached files asks each permission once; playing-card photos pick animals first. Database part (0664); the page follows in its own PR |
| Backlog item | none: a crash Lutan reported on 2026-12-29, built at his yes |
| Branch / worktree | `claude/photo-list-speed` @ `C:\Development\Animal_Shelter_photo-list-speed` |
| Dev server | not needed for this part: no page changed |
| PR | the database part |
| Tested by / date | Claude, 2026-12-29 |
| Carries a migration? | yes (0664, and 0665 which corrects its new function) |
| Tested at SHA | the head of this branch |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what was asked for: both parts Lutan said yes to, the photo list by animal first and the cheaper permission check
- [x] Files/areas touched listed: `supabase/migrations/0664` and `0665`, its harness, a decision file
- [x] Cards affected identified: no card's access changes. The rules rewritten are the two read rules on `attachments`; signed out is not affected (they apply to signed-in logins)
- [x] Anything explicitly **out of scope** written down: the page that calls the new function (next PR); the write rules

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every exit code 0:

```
=== gates: typecheck exited 0 after 124s
=== gates: lint exited 0 after 149s
=== gates: test exited 0 after 118s
=== gates: build exited 0 after 362s
gates: typecheck=0 lint=0 test=0 build=0
```

- [x] Since that run only SQL, its harness and docs changed (0665); the migration checks were run again on them and pass
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`or replace`, `drop policy if exists`)
- [x] Existing rows still read correctly after the change: old rules against new for 52 logins over 257 files of all sixteen kinds, in one rolled-back transaction: 52 identical lists
- [x] Constraints and defaults exercised: none added. The harness asserts who gets which photos (not medical, private, video, deceased, another shelter's, or without both permissions)
- [x] Down-migration written, or the reason one is not needed is stated: not needed; 0609's and 0652's policy text put back undoes it
- [x] Production apply plan stated for the release manager: apply 0664 and 0665 to production at the release, before the deploy

## 4. Functional checks

- [x] Happy path works end to end: with 1,500 bill files added on dev (rolled back), the photo list as Admin went from 3.7 s to 0.10 s, and every file as a login holding only clinic visits from 5.3 s to 0.06 s
- [ ] Data persists — n/a: nothing is written
- [ ] Create / edit / delete all exercised — n/a: the write rules are unchanged
- [ ] Empty state renders sensibly — n/a: no screen changed
- [ ] Invalid input is rejected with a readable message — n/a: no input added
- [x] Boundary cases checked: a folder typed as " MEDICAL ", a photo filed as both Shelter and Medical, a file on another shelter

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| Admin | files | same as before | same |
| each permission the rules name, alone, at each level, with and without a doctor's patients | files | same as before | same |
| none | files | none | none |
| signage without the resident record, and the reverse | the new function | nothing | nothing |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page added
- [ ] Manual updated — n/a: nothing to do differently
- [ ] Translatable strings — n/a: no words added
- [ ] Mobile viewport — n/a: no screen changed
- [ ] Browser console clean — n/a: no screen changed
- [ ] Network clean — n/a: no screen changed

## 6. Regression

- [x] The nearest checks still pass: harnesses `visiting_vet.sql` and `visit_invoice_pages.sql`, and `check-drive-file-access.mjs` (no disagreements for any login)
- [ ] Any shared file touched checked from a second page — n/a: no shared file touched
- [x] **Every fault leaves a test.** `supabase/harness/0664_playing_card_photos.sql` passes now, and fails with 0609's rule put back and with 0664's own function put back
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked — n/a: there is no item for this
- [x] Non-obvious design choices added: `docs/decisions/2026-12-29-attachment-list-speed.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: the line goes with the page, in the next PR
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** What was not measured is said so

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line matches production — deferred: release manager
- [ ] New secrets exist in production — deferred: release manager (none added)

### Migration ordering

- [x] **Does this PR contain both a migration and code that reads it?** No: the page follows
- [ ] Production dry run of 0664 and 0665 — deferred: release manager
- [x] Apply plan stated: `0664_attachment_list_speed.sql` then `0665_playing_card_photos_who_lives_here.sql`, production, before the deploy

### Rollback

- [x] Rollback position stated: safe to leave in place under older code

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | 0664's function left out photos of animals not yet placed or in hospital; found by comparing the page before and after | fixed by 0665, asserted in the harness |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | After the release, the Playing cards page opens | production |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-29

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the release

Manual verification by: n/a: nothing to look at in this part, no screen changed

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: the release manager reads it from the merged PR

Result: pass

Release manager acknowledgement: n/a: given at release time
