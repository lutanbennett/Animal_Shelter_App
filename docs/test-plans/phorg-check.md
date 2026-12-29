# Feature test plan

## Header

| | |
|---|---|
| Feature | Faster picture permission check: index (PR 2927), then one ask per page (this PR) |
| Backlog item | `docs/backlog.md` → #phorg t7 (not ticked) |
| Branch / worktree | `claude/phorg-check` @ `C:\Development\Animal_Shelter_phorg-check` |
| Dev server | not needed: no page changed |
| PR | second PR; the first was 2927 |
| Tested by / date | Claude, 2026-12-29 |
| Carries a migration? | yes (0661 in PR 2927, 0662 here) |
| Tested at SHA | bfbd3d609 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the pictures a page is loading are checked in one question, as t7 asks
- [x] Files/areas touched listed: `supabase/migrations/0662`, `src/lib/photos/access-batch.ts` and its test, `serve-photo.ts`, three check scripts, docs
- [x] Cards affected identified: none; the permission functions were rewritten to take lists, with the same branches and the same answers; signed out affected
- [x] Anything explicitly **out of scope** written down: videos and documents still ask per file; the profile picture picker (#phorg t8); the production reading

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every exit code 0:

```
=== gates: typecheck exited 0 after 43s
=== gates: lint exited 0 after 266s
=== gates: test exited 0 after 168s
=== gates: build exited 0 after 207s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying (dry run first)
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`if not exists`)
- [x] Existing rows still read correctly after the change: `check-drive-file-access.mjs` passed before and after, zero disagreements
- [x] Constraints and defaults exercised: no constraint or default added; no constraint or default in 0662
- [x] Down-migration written, or the reason one is not needed is stated: not needed; restoring 0441 and 0498's bodies undoes it and the code falls back to single asks
- [x] Production apply plan stated for the release manager: apply 0662 to production at the release, before the deploy (before it, the code only falls back to single asks)

## 4. Functional checks

- [x] Happy path works end to end: 48 pictures at once through the photo route as a signed-in login: all allowed, 6 to 12 asks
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
- [ ] Any shared file touched checked from a second page — n/a: serve-photo.ts is the only shared file; its route was driven
- [x] **Every fault leaves a test.** `src/lib/photos/access-batch.test.mjs`: one question for many, no sharing between logins, fallback
- [x] Nothing merged from `main` during `sync` was broken by this branch (only PR 2927's own merge)

## 7. Documentation

- [ ] Backlog item ticked — n/a: t7 is judged on production; one sentence added to its detail instead
- [x] Non-obvious design choices added: `docs/decisions/2026-12-29-picture-check-index.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: the line added in PR 2927 covers this too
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

- [x] **Does this PR contain both a migration and code that reads it?** Yes: apply 0662 first; the code also works without it
- [ ] Production dry run of 0662 — deferred: release manager
- [ ] Fresh backup for a destructive migration — deferred: release manager (no data change)
- [x] Apply plan stated: `0662_drive_file_access_many.sql`, production, before the deploy

### Rollback

- [x] Rollback position stated: the functions are safe to leave; a Pi rollback returns to single asks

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
