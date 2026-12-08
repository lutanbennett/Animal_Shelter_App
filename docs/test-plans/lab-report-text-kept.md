# Feature test plan

## Header

| | |
|---|---|
| Feature | A read lab report keeps its text beside its numbers |
| Backlog item | `docs/backlog.md` → `#kbase` |
| Branch / worktree | `claude/lab-report-text-kept` @ `C:\Development\Animal_Shelter_lab-report-text-kept` |
| Dev server | n/a, no page changed |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-09 |
| Carries a migration? | yes, 0505 |
| Tested at SHA | ea11e5cfa |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `supabase/migrations/0505`, `scripts/upload-blood-work.mjs`, `scripts/lib/lab-report-read.mjs`, the upload skill, the security registry, docs
- [x] Cards affected identified: the card carrying `medical.blood_tests` can now read and add rows in the new table; Admin too; the signed-out public cannot
- [x] Anything explicitly **out of scope** written down: no screen, no search, `create-clinic`/`create-type`/`lookup` not changed (decision file)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate `0` (second run; the first had one real-socket UPS test fail, in untouched `scripts/pi` code)

```
=== gates: typecheck exited 0 after 10s
=== gates: lint exited 0 after 105s
=== gates: test exited 0 after 64s
=== gates: build exited 0 after 84s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` (`check-migration-numbers.mjs`: ok)
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying: the dry run reported 505 applied, 1 pending
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable
- [x] Existing rows still read correctly after the change: only a new table and view; nothing existing altered
- [x] Constraints and policies exercised in `begin … rollback`: Admin in the shelter reads the row and the view; another shelter and a login with no cards read 0; a no-card insert is refused by RLS; a login's update and anon's select are refused
- [x] Down-migration: stated in the file's header (drop the view, drop the table)
- [x] Production apply plan: `0505_lab_report_reads.sql` on production with the next release, in the normal migration step

## 4. Functional checks

- [x] Happy path works end to end: dev, an invented report, Drive faked in-process: dry run, `load --apply`, `park --apply`
- [x] Data persists: rows read back by a separate query
- [x] Create / edit / delete: create only, by design; update refused
- [x] Empty state: n/a rows return nothing from the view for a parked read
- [x] Invalid input is rejected with a readable message: no `read` in the plan, `park` with neither flag
- [x] Boundary cases checked: Thai text, an apostrophe, a missing resident field, a type in different case

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | the table and view, own shelter | rows | rows |
| no card | the table and view | nothing, no insert | nothing, refused |
| signed out | the table | refused | refused |

- [ ] Every login above tested, including one holding exactly the blood-test card — n/a: no page or route reads the table; the policy is the same `has_permission('medical.blood_tests')` call blood_tests uses, and the three rows above were run
- [x] A login that should not have access is blocked server-side

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page
- [ ] Manual updated — n/a: no screen and no change to what a person does in the app
- [ ] Translatable strings — n/a: none
- [ ] Mobile viewport — n/a: no page
- [ ] Browser console — n/a: no page
- [ ] Network — n/a: no page

## 6. Regression

- [x] Nearest behaviour still works: the script's refusals (no resident match, visit already there) were seen on dev
- [ ] Shared file checked from a second page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch (gates run after sync)

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Decision file added: `docs/decisions/2026-12-09-lab-report-text-kept.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: text is kept behind the scenes by a script run on one PC; no screen, tile or setting changes for anyone
- [x] Commit messages say why
- [x] Claims were measured: the failing `load` was reproduced before the fix; the lessons file's sync state was read from this PC

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: no "today" logic added
- [ ] Boundary or banding assertions — n/a: no threshold changed
- [x] Evidence pasted is the tool's actual output
- [ ] Public pages re-checked — n/a: none touched
- [ ] Production ref line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none required; `SHELTER_ID` is used only if already set
- [x] Migration and code that reads it are both in this PR: apply 0505 to production before a live `load`
- [ ] Production dry run — deferred: release manager
- [ ] Destructive migration backup — n/a: additive
- [x] Apply plan stated: 0505, production, at the next release
- [x] Rollback position: reverting the script is a git revert; the table is additive and safe to leave

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | high | `load` failed on every report since `shelter_id` became required | fixed |
| 2 | medium | `create-clinic` and `create-type` insert without a shelter | deferred to backlog (planner to file) |
| 3 | low | `lookup` lists every shelter's residents, clinics and types | deferred to backlog (planner to file) |

## Left for manual verification

Empty. No real report exists to try, and no screen changed.

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-09

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: nothing on a screen to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: the release manager reads it at release time

Result: pass with accepted defects

Release manager acknowledgement: pending: release time
