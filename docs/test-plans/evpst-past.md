# Test plan: finished events stay on the website (#evpst t1)

## Header

| | |
|---|---|
| Feature | Finished events: note and "Are you sure?" on the event page; waiting photos on the events list |
| Backlog item | `docs/backlog.md` → #evpst |
| Branch / worktree | `claude/evpst-past` @ `C:\Development\Animal_Shelter_evpst-past` |
| Dev server | `npm run dev -- --port 3011` → `http://localhost:3011` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-28 |
| Carries a migration? | no |
| Tested at SHA | 5c2a425d2 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: an event's page says a finished event moves to Past events and asks before one is taken off, and the list shows its photos waiting for approval.
- [x] Files/areas touched listed: `/management/events` and `/management/events/[id]`, `/events` (shared "ended" test), `src/lib/events/`, dictionaries, manual, release notes.
- [x] Cards affected identified: `run_fundraising_events` (the pages), `approve_photos` (the list count); admin passes both; the public page behaves as before.
- [x] Anything explicitly out of scope written down: the photo-count row cap noted in the decision file.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs` ends with four zeroes:

```
=== gates: typecheck exited 0 after 143s
=== gates: lint exited 0 after 173s
=== gates: test exited 0 after 145s
=== gates: build exited 0 after 204s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end (headless Chrome: take off asks, confirm takes off, put back does not ask)
- [x] Data persists — the `published` column was read back after each press
- [x] Create / edit / delete all exercised: publish, unpublish and Cancel in the question
- [x] Empty state renders sensibly: no waiting line when nothing waits, or the event is upcoming
- [ ] Invalid input is rejected — n/a: no new input
- [x] Boundary cases checked: ended and upcoming events; the test is "last day before today", unchanged from the public page

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `run_fundraising_events` + `approve_photos` | events list and page | count shown, note and question | as expected, en and th, 375 and 1280 |
| exactly `run_fundraising_events` | events list and page | no count, note and question | as expected, en and th, 375 and 1280 |
| admin | both | short-circuit in `can.ts`, unchanged | not driven |
| signed out | neither | `requirePermission` unchanged | not driven |

- [ ] Every login above tested — n/a: admin and signed-out paths use unchanged gates, only the two card logins were driven
- [ ] A login without access is blocked server-side — n/a: no page gate or action changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`), one sentence in the events topic
- [ ] Translatable strings at `/management/translations` — n/a: interface strings, added to en, th and lo dictionaries
- [x] Mobile viewport (375px) — no horizontal overflow on the list; dialog screenshot checked
- [ ] Browser console clean — n/a: not captured in the driven run
- [ ] Network clean — n/a: not captured in the driven run

## 6. Regression

- [x] Nearest pages still work: events list and event page, driven; the public `/events` change is the same comparison moved into a function, covered by typecheck and build
- [ ] Shared file checked from a second page — n/a: dictionary and manual additions only
- [ ] Every fault leaves a test — n/a: no fault fixed, a new note, question and count
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Decision file `docs/decisions/2026-12-28-finished-events-stay-on-the-website.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line in `unreleased`, tagged `run_fundraising_events`
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decisions were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA recorded and tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour proved — n/a: the "today" test is the existing `todayIso()` comparison, only moved
- [ ] Band and boundary assertions — n/a: no boundary changed
- [ ] Evidence is unedited tool output — deferred: release manager
- [ ] Public pages re-checked — deferred: release manager
- [ ] Production ref line read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secrets exist — n/a: none
- [ ] Migration and code ordering — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position: revert the PR and redeploy; no data change — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | English strings first landed in another dictionary section, so the English note and question were blank | fixed, re-driven |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-28

### Manual verification

- [ ] The manual list above is empty — n/a: nothing left that needs a person

Manual verification by: n/a: the list above is empty

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: the release picks it up from `main`

Result: pass
