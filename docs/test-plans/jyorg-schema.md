# Feature test plan

## Header

| | |
|---|---|
| Feature | Origin views also list recently adopted animals (schema) |
| Backlog item | `docs/backlog.md` → `#jyorg` t1 |
| Branch / worktree | `claude/jyorg-schema` @ `C:\Development\Animal_Shelter_jyorg-schema` |
| Dev server | none: no UI in this PR |
| PR | this one |
| Tested by / date | Claude, 2027-01-01 |
| Carries a migration? | yes: 0684 |
| Tested at SHA | 2b13ee742 |

## 1. Scope and risk

- [x] One sentence: `public_origin_stories` and `public_origin_media` also list animals in `public_recent_adoptions`.
- [x] Files: 0684, its harness, a decision.
- [x] Cards affected: none. Signed-out public affected (an adopted animal's approved origin content becomes readable).
- [x] Out of scope: the journey page itself (PR #3034); `/adopt/<id>/origin` stays a 404 for adopted animals.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — branch cut from `origin/main` today
- [x] `node scripts/gates.mjs` ends with every exit code 0:

```
=== gates: typecheck exited 0 after 159s
=== gates: lint exited 0 after 290s
=== gates: test exited 0 after 192s
=== gates: build exited 0 after 234s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` (0683), and no other in-flight branch carries one
- [x] `apply-migrations.mjs --status` reviewed: 684 applied, nothing pending before this file
- [x] `--dry-run` reviewed: ok
- [x] Applied to **dev** and recorded
- [x] File is re-runnable (`create or replace view`)
- [x] Existing rows still read correctly: `check-public-views.mjs` 838 assertions all ok
- [x] `supabase/harness/origin_views_recent_adoptions.sql` (anon role): adopted animal's approved story and media show; unapproved file hidden and refused by the proxy test; another shelter sees nothing; adoption older than 90 days and a deceased animal are not listed. `origin_media_public.sql` still passes
- [ ] Down-migration written — n/a: the header of 0684 states how to undo it
- [x] Production apply plan: apply 0684 to production before the release that carries PR #3034

## 4. Functional checks

- [ ] Happy path — n/a: no UI; the harness reads the views
- [ ] Data persists — n/a: no writes
- [ ] Create / edit / delete — n/a: views only
- [ ] Empty state — n/a: no UI
- [ ] Invalid input — n/a: no input
- [x] Boundary cases: 90-day window, deceased, unapproved

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| signed out (anon role, harness) | approved rows for an adopted animal only | as stated | pass |

- [x] Every login above tested
- [x] Refused server-side: views and `is_public_drive_file` asked as anon

## 5. Cross-cutting

- [ ] Nav entry — n/a: none
- [ ] Manual — n/a: nothing visible yet
- [ ] Translatable strings — n/a: none
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console — n/a: no UI
- [ ] Network — n/a: no UI

## 6. Regression

- [x] `check-public-views.mjs` and the 0674 harness pass
- [ ] Shared file from a second page — n/a: none touched
- [x] Test for the change: `supabase/harness/origin_views_recent_adoptions.sql`
- [ ] Nothing merged from `main` was broken — n/a: nothing merged

## 7. Documentation

- [ ] Backlog item ticked — n/a: ticked in PR #3034, which finishes it
- [x] Decision in `docs/decisions/2027-01-01-origin-views-recent-adoptions.md`
- [ ] `README.md` — n/a: does not describe origins
- [ ] **Release notes.** n/a: nothing visible until PR #3034
- [x] Commit messages say why
- [x] Claims measured on the dev database

## 8. Pre-production gate

- [ ] Tested SHA is tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: the 90-day window is the existing view's
- [ ] Boundary both sides — n/a: window reused, not changed
- [x] Evidence pasted is the tool's output
- [ ] Public pages re-checked after purge — deferred: release manager
- [ ] Production deploy line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration ordering: 0684 before the deploy — deferred: release manager
- [ ] Production dry run — deferred: release manager
- [ ] Backup for a rewriting migration — n/a: views only
- [x] Apply plan stated: 0684, production, before the deploy
- [x] Rollback: views can stay; the old code ignores the extra rows

## Defects found

| # | Severity | What | Status |
|---|---|---|---|

## Left for manual verification

Nothing: no screen changes.

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2027-01-01

### Manual verification

- [ ] The manual list above is empty — n/a: no screen to look at

Manual verification by: n/a: no screen changes

### Result

- [x] Open defects are fixed or accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is in the PR's files
- [ ] Handed to the production release manager — n/a: the planner batches the release

Result: pass

Release manager acknowledgement: pending: the release that carries this
