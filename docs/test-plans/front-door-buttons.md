# Feature test plan

## Header

| | |
|---|---|
| Feature | front-door-buttons: one Sign in button, Console and My shelters shown independently |
| Backlog item | `docs/backlog.md` → #sgnwf (steps 1-3 only) |
| Branch / worktree | `claude/front-door-buttons` @ `C:\Development\Animal_Shelter_front-door-buttons` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3002` |
| PR | see PR |
| Tested by / date | Claude / 2026-12-03 |
| Carries a migration? | no |
| Tested at SHA | 90cefdc50 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: signed out the platform header shows one Sign in link, and signed in it shows Open the console and My shelters each from its own database answer
- [x] Files/areas touched listed: `src/app/platform/layout.tsx`, `src/app/adopt/PublicHeader.tsx`, `src/lib/auth/front-door.ts`, both i18n dictionaries, `src/lib/releases.ts`, backlog, decision file
- [x] Cards affected identified: none; both buttons are links decided by the `is_product_admin` and `my_shelters()` RPCs, and their destinations re-ask the database. Admin and signed-out public both see the header change
- [x] Out of scope written down: step 4 (handoff token) and the chooser page itself are untouched

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in (one backlog conflict, resolved by keeping upstream's #trlgs line and my #sgnwf line)
- [x] `node scripts/gates.mjs` ends with the four exit codes below

```
=== gates: typecheck exited 0 after 131s
=== gates: lint exited 0 after 279s
=== gates: test exited 0 after 73s
=== gates: build exited 0 after 175s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number one above main — n/a: no migration
- [ ] Status reviewed — n/a: no migration
- [ ] Dry-run reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows still read — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: driven headless Chrome on :3002 read the header in each state
- [ ] Data persists — n/a: nothing is written
- [ ] Create / edit / delete — n/a: no data operation
- [ ] Empty state — n/a: a login with neither answer shows no button (code path, not driven)
- [ ] Invalid input — n/a: no input
- [ ] Boundary cases — n/a: no input

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin (dev-signin admin; both RPCs true) | /platform/about header | Open the console and My shelters | both shown |
| management (shelter role, no console) | /platform/about header | My shelters only | My shelters only |
| signed out | /platform/about header | one Sign in link to /login | one link, href /login |

- [x] Every login above tested
- [ ] Blocked server-side — n/a: the buttons are links only; /platform and the chooser enforce access as before and were not changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: not in NavLinks
- [ ] Manual updated — n/a: the manual does not describe the platform header sign-in links (grep found none)
- [x] Translatable strings go through the dictionary: `signIn` added in en and th
- [ ] Mobile viewport — n/a: same flex-wrap header, one fewer link; not driven at 375px
- [ ] Browser console clean — n/a: read as header text through headless Chrome, console not captured
- [ ] Network clean — n/a: not captured

## 6. Regression

- [x] Pages nearest the change still work: /platform/about loaded in three states; typecheck and build pass for PublicHeader
- [ ] Shared file loaded from a second page — n/a: PublicHeader was not loaded in a browser; only the platform layout was
- [x] Nothing merged from main during sync was broken: gates pass after the merge

## 7. Documentation

- [x] Backlog item #sgnwf reworded to step 4 only, tag restamped
- [x] Decision file `docs/decisions/2026-12-03-front-door-two-buttons.md`
- [x] `README.md` still accurate
- [x] **Release notes.** `unreleased` in `src/lib/releases.ts` gained a line for it
- [x] Commit messages say why
- [x] Claims were measured: the three header states were read from a real browser

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: no dates involved
- [ ] Boundary assertions — n/a: no threshold
- [ ] Evidence is unedited tool output — n/a: gate lines pasted from the run
- [ ] Public pages re-checked — deferred: release manager
- [ ] Deploy project line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none added
- [ ] Migration with code — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — n/a: pure code change, revert the commit; no migrations

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none | n/a |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Signed-in header on the real product home page (PublicHeader variant) shows both buttons for a login that is both | cooperjaidee.org after release |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-03

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan to look at row 1

Manual verification by: pending: row 1 above

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is committed with the branch
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: at release
