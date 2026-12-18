# Test plan: emhld-inapp

## Header

| | |
|---|---|
| Feature | While Drive is disconnected, a bill added in the app is held, not refused |
| Backlog item | `docs/backlog.md` → #emhld t6 |
| Branch / worktree | `claude/emhld-inapp` @ `C:\Development\Animal_Shelter_emhld-inapp` |
| Dev server | `npm run dev -- --port 3007` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-18 |
| Carries a migration? | no |
| Tested at SHA | 662f7d064 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `/api/bills/new`, `src/app/bills/BillsInbox.tsx`, `src/app/UploadCentreSheet.tsx`, `src/components/PhotoStorage.tsx`, `src/lib/holding/`, `src/lib/google/photo-storage.ts`, layout, dictionaries, the lint allow-list and the two service-role registries
- [x] Cards affected identified: the record a bill and Bills cards gain holding while disconnected; no access rule changes
- [x] Out of scope written down: the drain (t3), counts and banner (t4, t9), uploads attached to records (t7), maintenance-job receipts (t13)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every exit code `0`

```
=== gates: typecheck exited 0 after 12s
=== gates: lint exited 0 after 225s
=== gates: test exited 0 after 132s
=== gates: build exited 0 after 72s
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
- [ ] Production apply plan — n/a: no migration; 0561 goes with the release that carries it

## 4. Functional checks

Driven on 2026-12-18 in headless Chrome on port 3007 against the dev database and the real platform Drive, with this server only given a
bad `GOOGLE_OAUTH_REFRESH_TOKEN`. Login: admin. Output:

```
before {"held":[],"holding":[],"cards":39}
bills input disabled: false
BILLS: 1 file is held, waiting for Google Drive to be reconnected. It is not in the Bills inbox yet. | alerts: 0
after bills page: held emhld-proof-a.pdf (bills, uploaded_by set, filed_at null), cards 39
SHEET: ... Google Drive is not connected. A bill added now is held until it is ... What is it? Pick one… A bill or receipt
SHEET AFTER: 1 file is held, waiting for Google Drive to be reconnected. It is not in the Bills inbox yet.
after sheet: held emhld-proof-a.pdf and emhld-proof-b.pdf, cards 39
resident sheet types: [ 'Pick one…', 'A bill or receipt' ] input disabled: false
photos/add disabled: [ true, true ]
drive copy deleted 204 (x2); holding folder deleted 204
after cleanup {"held":[],"holding":[],"cards":39}
```

- [x] Happy path works end to end
- [x] Data persists (held_files rows read back)
- [x] Create / delete exercised: held rows and Drive copies created, then removed; no card left behind (39 before and after)
- [ ] Empty state — n/a: no list added
- [ ] Invalid input is rejected with a readable message — n/a: the route's type and size checks are unchanged and run before holding
- [x] Boundary cases checked: past 7 days, over the cap, never connected (unit tests of the shared helper, `hold-file.test.mjs`); an upload with no message key (new test)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | Bills, Add a file | holds | as expected (driven) |
| exactly `record_bill` or `bills` | same | holds; the route asks the same activity as before | not driven: no access rule changed |
| signed out | route | refused as before | code unchanged |

- [ ] Every login above tested — n/a: no access rule, page or grant changed; the hold runs only after the existing card check and the login's own inbox insert
- [ ] Server-side block — n/a: `refuseUnlessAllowed` is unchanged and runs first

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page
- [ ] Manual — n/a: the manual does not describe the disconnected state
- [x] Translatable strings: the two new sentences are in the English and Thai dictionaries
- [ ] Mobile viewport — n/a: one sentence added inside existing layouts
- [ ] Browser console — n/a: not captured in the headless run
- [ ] Network clean — n/a: not captured in the headless run

## 6. Regression

- [x] Nearest pages checked: `/bills`, a resident record's Add a file, `/photos/add` (still greyed)
- [x] Shared `PhotoStorageNotice` checked from a second page (`/photos/add`, old sentence)
- [x] Nothing merged from `main` during `sync` was broken (docs only)

## 7. Documentation

- [x] Backlog task t6 ticked in `docs/backlog-tasks.json` on this branch
- [x] Decision file `docs/decisions/2026-12-18-holding-in-app-uploads.md`
- [ ] `README.md` — n/a: nothing it describes changed
- [x] **Release notes.** One line added to `unreleased`, tagged with the record a bill and Bills cards
- [x] Commit messages say why, not just what
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — n/a: test has no platform Drive settings (t12), so holding cannot run there
- [ ] Smoke-tested on test — n/a: same reason (t12)
- [ ] Timezone-sensitive behaviour — n/a: the 7 days are elapsed time, not calendar dates
- [ ] Boundary band — n/a: no new threshold
- [x] Evidence pasted is the tool's output (abridged where marked)
- [ ] Public pages — n/a: none changed
- [ ] Deploy ref line — deferred: release manager
- [ ] strip-baked-env line — deferred: release manager
- [ ] New secret or env var — n/a: none
- [ ] Migration ordering — n/a: no migration in this PR
- [ ] Rollback — n/a: code only; reverting it leaves held rows waiting, which the schema already allows

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Maintenance-job receipt stays greyed while disconnected | deferred: #emhld t13 |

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

- [ ] The manual list above is empty — n/a: nothing left for a person to look at

Manual verification by: n/a: driven in a headless browser; nothing left for a person

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: it is in the PR's diff
- [ ] Handed to the production release manager — pending: with the next release

Result: pass

Release manager acknowledgement: pending: next release
