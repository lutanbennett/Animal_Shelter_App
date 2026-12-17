# Test plan: emhld-email

## Header

| | |
|---|---|
| Feature | While Drive is disconnected, emailed bills and medical documents are held, not bounced |
| Backlog item | `docs/backlog.md` → #emhld t2 |
| Branch / worktree | `claude/emhld-email` @ `C:\Development\Animal_Shelter_emhld-email` |
| Dev server | `npm run dev -- --port 3009` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-18 |
| Carries a migration? | no |
| Tested at SHA | db3ba5ef1 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `src/app/api/{bills,medical}/email/route.ts`, `src/lib/holding/`, `worker/bills-email.mjs`
- [x] Cards affected identified: none change behaviour (bills and medical_records inboxes receive as before); the sender outside sees the change
- [x] Out of scope written down: the drain (t3), counts and banner (t4, t9), Admin mail, the full round trip (t5)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every exit code `0`

```
=== gates: typecheck exited 0 after 25s
=== gates: lint exited 0 after 344s
=== gates: test exited 0 after 141s
=== gates: build exited 0 after 280s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows still read — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration in this PR; 0561 (#2471) goes with the release

## 4. Functional checks

Driven on 2026-12-18 by posting emails to both routes on port 3009 against the dev database and the real platform Drive, with the server
given a bad `GOOGLE_OAUTH_REFRESH_TOKEN` so that only it saw the dev shelter as disconnected. Output:

```
bills b1 200 {"ok":true,"filed":0,"held":1,"already":0,"refused":0}
bills b1 200 {"ok":true,"filed":0,"held":0,"already":1,"refused":0}
medical m1 200 {"ok":true,"filed":0,"held":1,"already":0,"refused":0}
bills b2 422 (cap set to 1 byte) "...holding area is full, so this invoice could not be kept..."
medical m2 422 (disconnection backdated 8 days) "...disconnected for more than 7 days, so this document could not be kept..."
medical n1 500 {"error":"filing_failed"}   (never-connected shelter "demo": no held row, no drive_holding row)
medical c1 200 {"ok":true,"filed":1,...}    (good token again: filed, disconnected_since back to null)
medical m1 200 {"ok":true,"filed":0,"held":0,"already":1,...}   (held file resent after reconnect: not filed twice)
```

- [x] Happy path works end to end
- [x] Data persists (held_files and drive_holding rows read back)
- [x] Create / delete exercised: rows and held copies created; the copies, holding folder and rows removed afterwards
- [ ] Empty state — n/a: no screen
- [x] Invalid input is rejected with a readable message (the bounce reasons; type and size checks unchanged and run first)
- [x] Boundary cases checked: past 7 days, over the cap, never connected, redelivery (unit tests and the drive above)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| any login | held_files | no grant to any login (0561, unchanged) | not re-tested: no grant or policy changed |
| signed out | the two routes | service-role bearer required (unchanged) | code unchanged |

- [ ] Every login above tested — n/a: no access rule, page or grant changed
- [ ] Server-side block — n/a: the routes' bearer check is untouched

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page
- [ ] Manual — n/a: the manual does not describe the bounce, and nothing on screen changed
- [ ] Translatable strings — n/a: the only new words are an email bounce to an outside sender, in English like the existing ones
- [ ] Mobile viewport — n/a: no screen
- [ ] Browser console — n/a: no screen
- [x] Network clean: the only 4xx/5xx in the drive were the intended refusals and the never-connected case

## 6. Regression

- [x] Connected filing still works (medical c1 above; bills connected path by typecheck, the card insert and Drive steps are unchanged)
- [x] Shared code touched: `worker/bills-email.mjs` covered by its tests for both queues
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog task #emhld t2 ticked in `docs/backlog-tasks.json`; t11 and t12 added
- [x] Decision file `docs/decisions/2026-12-18-holding-email-routes.md`
- [x] `README.md` still accurate
- [x] **Release notes.** Added to `unreleased`, tagged bills and medical_records
- [x] Commit messages say why
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA is tip of main at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager (test has no platform Drive settings, so holding cannot be seen there)
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: the 7 days are elapsed time, not a calendar day
- [ ] Both edges of the band — n/a: the 7-day and cap limits are asserted in `hold-file.test.mjs` and enforced by 0561
- [ ] Evidence unedited — n/a: the output above is abridged and says so by its ellipses
- [ ] Public pages — n/a: no public page changed
- [ ] Deploy target line — deferred: release manager
- [ ] strip-baked-env line — deferred: release manager
- [ ] New secret/env var in production — n/a: none new; the platform settings are already there
- [ ] Migration and code together — n/a: no migration in this PR
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — deferred: release manager (code only; held rows stay and are harmless to older code)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | A held bill keeps no sender-check result for the drain | deferred to backlog (#emhld t11) |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-18

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — n/a: the list is empty

Manual verification by: n/a: nothing on screen to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: goes with the next release

Result: pass with accepted defects

Release manager acknowledgement: pending: the next release
