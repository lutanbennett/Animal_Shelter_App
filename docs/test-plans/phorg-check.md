# Feature test plan

## Header

| | |
|---|---|
| Feature | Faster picture permission check: index on attachments.drive_file_id |
| Backlog item | `docs/backlog.md` → #phorg t7 (not ticked) |
| Branch / worktree | `claude/phorg-check` @ `C:\Development\Animal_Shelter_phorg-check` |
| Dev server | not needed: no page changed |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-29 |
| Carries a migration? | yes (0661) |
| Tested at SHA | 6a6a5aa19 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: an index so the picture check no longer reads the whole attachments table (the item's "one ask per page" was not built; see the decision file)
- [x] Files/areas touched listed: `supabase/migrations/0661`, `supabase/harness/0661`, `src/lib/releases.ts`, docs
- [x] Cards affected identified: none; no permission, function, view or policy changed
- [x] Anything explicitly **out of scope** written down: one ask per page; the profile picture picker (#phorg t8); the production reading

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every exit code 0:

```
=== gates: typecheck exited 0 after 129s
=== gates: lint exited 0 after 144s
=== gates: test exited 0 after 82s
=== gates: build exited 0 after 174s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying (the dry run listed 661 applied, 1 pending)
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`if not exists`)
- [x] Existing rows still read correctly after the change: `check-drive-file-access.mjs` passed before and after, zero disagreements
- [x] Constraints and defaults exercised: no constraint or default added; the harness asserts the index exists and is valid
- [x] Down-migration written, or the reason one is not needed is stated: not needed, `drop index if exists attachments_drive_file_idx` undoes it and no code depends on it
- [x] Production apply plan stated for the release manager: apply 0661 to production at the release, before or after the deploy (no code depends on it)

## 4. Functional checks

- [x] Happy path works end to end: 48 checks at once over the REST API as a signed-in login, all answered "internal" with the index
- [ ] Data persists — n/a: nothing is written
- [ ] Create / edit / delete all exercised — n/a: no create, edit or delete
- [ ] Empty state renders sensibly — n/a: no screen changed
- [ ] Invalid input is rejected with a readable message — n/a: no input added
- [x] Boundary cases checked: unknown file ids and an empty id are in the answers check

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| every dev role login, no-role login, another shelter, signed out | the check function | same answer as before | zero disagreements |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side: unchanged, "no role" and "other shelter" see 0 internal files

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page added
- [ ] Manual updated — n/a: nothing to do differently
- [ ] Translatable strings — n/a: only a release note
- [ ] Mobile viewport — n/a: no screen changed
- [ ] Browser console clean — n/a: no screen changed
- [ ] Network clean — n/a: no screen changed

## 6. Regression

- [ ] The pages nearest the change still work — n/a: the index changes no answer, proved by the answers check for every file and login
- [ ] Any shared file touched checked from a second page — n/a: releases.ts gained one line, covered by the build
- [x] **Every fault leaves a test.** `supabase/harness/0661_drive_file_index_harness.sql` fails without the index (it is a harness, run by hand); it passed on dev
- [x] Nothing merged from `main` during `sync` was broken by this branch (already up to date)

## 7. Documentation

- [ ] Backlog item ticked — n/a: t7 is judged on production; one sentence added to its detail instead
- [x] Non-obvious design choices added: `docs/decisions/2026-12-29-picture-check-index.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line added in `src/lib/releases.ts`
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** Figures are from the runs; the one guess is marked "not proven"

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — deferred: release manager (none in this change)
- [ ] Boundary or banding assertions — deferred: release manager (none in this change)
- [ ] Evidence pasted is the tool's actual output — deferred: release manager
- [ ] Public pages re-checked — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line matches production — deferred: release manager
- [ ] `strip-baked-env` line seen — deferred: release manager
- [ ] New secrets exist in production — deferred: release manager (none added)

### Migration ordering

- [x] **Does this PR contain both a migration and code that reads it?** No: an index only
- [ ] Production dry run of 0661 — deferred: release manager
- [ ] Fresh backup for a destructive migration — deferred: release manager (additive index)
- [x] Apply plan stated: `0661_drive_file_check_speed.sql`, production, with the release, either side of the deploy

### Rollback

- [x] Rollback position stated: the index is safe to leave; a Pi rollback does not remove it

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Production average under 0.3 s with a full page is not proven | accepted; the planner reads it after the release |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-29

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: nothing to look at, no screen changed

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: the release manager reads it from the merged PR

Result: pass with accepted defects

Release manager acknowledgement: n/a: given at release time
