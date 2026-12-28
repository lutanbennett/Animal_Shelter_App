# Feature test plan

## Header

| | |
|---|---|
| Feature | Receipt likeness search: up to three suppliers, bill type and usual split |
| Backlog item | `docs/backlog.md` → #rcsim t2 |
| Branch / worktree | `claude/rcsim-search` @ `C:\Development\Animal_Shelter_rcsim-search` |
| Dev server | port 3006 |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-28 |
| Carries a migration? | no |
| Tested at SHA | b316543e3 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — a server function that, given a new receipt's text, phones and names, returns up to three suppliers with their matching receipts, bill kind and split
- [x] Files/areas touched listed — `src/lib/bills/receipt-likeness.ts`, `suggest-from-receipt.ts`, the test, a decision file, `docs/backlog-tasks.json`
- [x] Cards affected identified — none change; the function answers only a login whose cards give `bills.all`
- [x] Anything explicitly **out of scope** written down — no screen (t4), no 200-bill test (t3), no reading of real receipts (t1)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs` ends with every exit code `0`

```
=== gates: typecheck exited 0 after 126s
=== gates: lint exited 0 after 344s
=== gates: test exited 0 after 174s
=== gates: build exited 0 after 320s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — a temporary dev route (not committed) called the function over the 13 invented sample rows with a signed-in session
- [ ] Data persists — n/a: the function only reads
- [ ] Create / edit / delete — n/a: the function only reads
- [x] Empty state renders sensibly — a login with no readable texts gets an empty list
- [ ] Invalid input rejected — n/a: no user input; an empty query matches nothing
- [x] Boundary cases checked — unit tests: unlike receipt, shared phone, more than three suppliers, bill left out, unpriced line

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | the function has no address | suggestions when a screen calls it | not driven: Admin passes `has_permission` |
| exactly `bills` | 13 sample texts | suggestions | suggestions returned |
| exactly `view_residents` | nothing | empty | 0 texts visible, empty |
| signed out | nothing | refused | no address exists; `anon` has no grant on the table (0649) |

- [ ] Every login above tested — n/a: admin and signed out have nothing to reach until a screen calls the function; the two card logins were driven
- [x] A login that should not have access is blocked server-side — `view_residents` reads no rows through row security

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page
- [ ] Manual updated — n/a: nothing a user can see
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport — n/a: no page
- [ ] Browser console — n/a: no page
- [ ] Network — n/a: no page

## 6. Regression

- [ ] Pages nearest the change — n/a: new files only, nothing imports them yet
- [ ] Shared file touched — n/a: no shared file
- [ ] Every fault leaves a test — n/a: fixes no fault; new behaviour is tested in `src/lib/bills/receipt-likeness.test.mjs`
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing was merged

## 7. Documentation

- [x] Backlog item — task t2 ticked in `docs/backlog-tasks.json`; the story stays open
- [x] Design choices in `docs/decisions/2026-12-28-receipt-likeness-search.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: no screen calls the search yet, so nobody would notice
- [x] Commit messages say why
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA is tip of `main` — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — n/a: no address calls the function
- [ ] Timezone behaviour — n/a: nothing derives today
- [ ] Boundary assertions both sides — n/a: no date boundary; thresholds are recorded as first guesses for t3
- [ ] Evidence unedited — deferred: release manager
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] Production Supabase ref line — deferred: release manager
- [ ] strip-baked-env line — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration and code together — n/a: no migration here; 0649 is its own, earlier
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — deferred: release manager; reverting the code is enough

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none | |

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

- [x] The manual list above is empty

Manual verification by: n/a: no screen, nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: the PR is opened next
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: release
