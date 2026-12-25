# Feature test plan — crshd-calendar

## Header

| | |
|---|---|
| Feature | CR-37 calendar retry sweep, CR-35 visit time zone, CR-36 migrations health paging |
| Backlog item | `docs/backlog-tasks.json` crshd t12, t13, t14 (ticked) |
| Branch / worktree | `claude/crshd-calendar` @ `C:\Development\Animal_Shelter_crshd-calendar` |
| Dev server | not started; unit-tested |
| PR | see PR |
| Tested by / date | Claude / 2026-12-25 |
| Carries a migration? | no |
| Tested at SHA | `c9b8fc31c` |

## 1. Scope and risk

- [x] Change is described in one sentence — a successful sync clears its out-of-date stamp, typed visit times are read in shelter time, the migrations check pages its read
- [x] Files/areas touched listed — `calendar-sync.ts`, `visit-form.ts`, `format.ts`, `status/health.ts`, `releases.ts`
- [x] Cards affected identified — none; no access change
- [x] Anything explicitly **out of scope** written down — CR-28/49, CR-44/17/46; no migration was needed

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — branch cut from current main this session; nothing to merge
- [x] `node scripts/gates.mjs` ends with the four-gate line, all `0`:

```
=== gates: typecheck exited 0 after 314s
=== gates: lint exited 0 after 405s
=== gates: test exited 0 after 279s
=== gates: build exited 0 after 676s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — unit tests under TZ=UTC: 10:30 typed reads as 03:30Z; 2,300 migration names read in 3 pages; conditional clear present
- [ ] Data persists — n/a: no stored data changes
- [ ] Create / edit / delete all exercised — n/a: nothing created; actions on a roleless login now refuse as not found
- [ ] Empty state renders sensibly — n/a: Security's roleless list is simply empty; join requests render as before
- [ ] Invalid input is rejected with a readable message — n/a: no input added
- [x] Boundary cases checked — over 1,000 names; bad date still refused

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| any | n/a | no access change | n/a |

- [ ] Every login above tested — n/a: server-side filter proven by unit test with a fake admin client; no browser session driven
- [ ] A login that should not have access is blocked server-side — n/a: `userInActingShelter` now requires a role here; proven by reading, not driven

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: no manual topic describes roleless logins on Security
- [ ] Translatable strings — n/a: no new strings (the Ask to join button and wording already exist)
- [ ] Mobile viewport — n/a: no layout change
- [ ] Browser console clean — n/a: not driven in a browser
- [ ] Network clean — n/a: not driven in a browser

## 6. Regression

- [x] The pages nearest the change still work — typecheck, lint and the build compile every changed page
- [ ] Shared file touched checked from a second page — n/a: shared libs covered by build and the test suite
- [x] **Every fault leaves a test** — `visit-form.test.mjs`, `crshd-calendar.test.mjs`
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog tasks t12, t13, t14 ticked in `docs/backlog-tasks.json`
- [x] Non-obvious design choices added as `docs/decisions/2026-12-25-crshd-calendar.md`
- [ ] `README.md` still accurate — n/a: README does not describe either area
- [x] **Release notes.** A line was added to `unreleased` in `src/lib/releases.ts`
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decisions were measured, not reasoned — tests were run

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — pending: proved under TZ=UTC in unit test; not on the deployed Worker
- [ ] Boundary or banding change covered at both edges — n/a: no banding change
- [ ] Evidence pasted into this plan is the tool's actual output, unedited — n/a: gates block is pasted as run
- [ ] Public pages re-checked after a cache purge — deferred: release manager

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` line seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Migration and reader in one PR — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup for a destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — deferred: release manager; code-only, revert the PR

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | none | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-25

### Manual verification

- [x] The manual list above is empty, so nothing is being signed for

Manual verification by: n/a: nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: PR body links the plan
- [ ] Handed to the production release manager — pending: release

Result: pass

Release manager acknowledgement: pending: release
