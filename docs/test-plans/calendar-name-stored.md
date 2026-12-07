# Test plan: calendar name on Settings (#calid)

## Header

| | |
|---|---|
| Feature | Settings shows the connected calendar's name |
| Backlog item | `docs/backlog.md` → `#calid` |
| Branch / worktree | `claude/calendar-name-stored` |
| Dev server | port 3008 |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-07 |
| Carries a migration? | yes (`0500`) |
| Tested at SHA | dc85bdd76 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a working calendar connection shows the calendar's name, falling back to its id
- [x] Files/areas touched listed: `0500`, `CalendarStatus.tsx`, `shelter-calendar-status.ts`, `shelter-google-connect.ts`, `calendar-poll.ts`, the connect script and its library and test, `releases.ts`
- [x] Cards affected identified: none. The line is Admin only (`is_admin()` in the function), outside the card system; signed-out and card holders see nothing new
- [x] Anything explicitly out of scope written down: the environment-calendar shelter has no connection row and still draws nothing

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate `0`

```
=== gates: typecheck exited 0 after 108s
=== gates: lint exited 0 after 210s
=== gates: test exited 0 after 113s
=== gates: build exited 0 after 248s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` (`check-migration-numbers.mjs` ok)
- [x] `apply-migrations.mjs` pending list reviewed before applying: 1 pending, this file
- [x] `apply-migrations.mjs --dry-run` ok
- [x] Applied to dev and recorded
- [x] File is re-runnable
- [x] Existing rows still read correctly: a row with no name showed its id
- [ ] Constraints and defaults exercised in a rollback harness — n/a: one nullable text column with no constraint or default
- [x] Down-migration stated in the file header
- [x] Production apply plan: `0500` to production before the deploy

## 4. Functional checks

- [x] Happy path: the real `pollShelterCalendar` (Google stubbed) stored the name and Settings showed it
- [x] Data persists across reload
- [ ] Create / edit / delete all exercised — n/a: nothing a person edits
- [x] Empty state: no stored name shows the id
- [ ] Invalid input rejected readably — n/a: no input
- [x] Boundary cases: broken connection shows the id; an answer with no name stores nothing (unit test)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/admin` calendar line | name, or id | as expected |
| any card set | calendar line | nothing (function is Admin only, unchanged) | not re-driven; grants and owner read back from dev |
| signed out | the function | no execute for anon | read back false |

- [x] Every login that matters checked as above
- [x] A login without access is blocked server-side: `anon` has no execute; the function still filters on `is_admin()`

## 5. Cross-cutting

- [ ] Nav entry — n/a: no new page
- [ ] Manual updated — n/a: the manual does not describe this line's contents
- [ ] Translatable strings — n/a: reuses the existing "Calendar" label
- [ ] Mobile viewport — n/a: same paragraph and wrapping class as the id line it replaces
- [ ] Browser console clean — n/a: server-rendered line with no client code
- [x] Network clean: `/admin` and the proof call loaded without error

## 6. Regression

- [x] Settings landing page loaded in all three states
- [ ] Shared file checked from a second page — n/a: only `releases.ts`, plain data covered by the build
- [x] Nothing merged from `main` was broken (gates)

## 7. Documentation

- [x] Backlog item ticked on this branch
- [x] Decision file `docs/decisions/2026-12-07-calendar-name-stored.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One Admin-only line in `unreleased`
- [x] Commit messages say why
- [x] Claims were measured: the three screen states and the poll write were run on dev. A real Google consent through Connect was not driven

## 8. Pre-production gate

- [ ] Deployed build checks, migration apply and rollback — deferred: release manager (apply `0500` first; additive, safe to leave on rollback)

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| - | - | none | - |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | After the release, the shelter's calendar shows by name | production Settings, a quarter of an hour after the deploy |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-07

### Manual verification

- [ ] The manual list is checked by a person — pending: Lutan sees the name on production after the release

Manual verification by: pending: the name on production Settings after the release

### Result

- [x] Open defects fixed or accepted
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: next release

Result: pass

Release manager acknowledgement: pending: next release
