# Feature test plan

## Header

| | |
|---|---|
| Feature | `dev-signin.mjs --cards` looks its role up by `(shelter_id, key)` |
| Backlog item | `docs/backlog.md` → `#dvdup` |
| Branch / worktree | `claude/dev-signin-duplicate-role` @ `C:\Development\Animal_Shelter_dev-signin-duplicate-role` |
| Dev server | not started: a script fix with no page |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-11-29 |
| Carries a migration? | no |
| Tested at SHA | 10d109b2c (the fix commit; this plan follows it) |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the `--cards` path resolves its shelter as the role path does and reads its role back by `(shelter_id, key)`
- [x] Files/areas touched listed: `scripts/dev-signin.mjs` only, plus the backlog tick, a decision file and this plan
- [x] Cards affected identified: none; no card's grants change. Admin and the signed-out public are unaffected; it is a developer script against dev
- [x] Out of scope written down: the card-set hashing, port keying and aal2 path are unchanged; nothing under `supabase/`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs`, all four exit 0:

```
=== gates: typecheck exited 0 after 195s
=== gates: lint exited 0 after 660s
=== gates: test exited 0 after 122s
=== gates: build exited 0 after 479s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised in a harness — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

All run on 2026-11-29 against the dev database on port 3005, and each exit code read.

- [x] Happy path works end to end: **reproduced first**, by inserting the throwaway key `dev_signin_cards_9d14f755_3005` on test-shelter-2 beside the Lanna one; `--cards run_merch_shop --port 3005` then died with `PGRST116 … The result contains 2 rows`. After the fix the same command exits 0, and the login reads back holding exactly the Lanna role (one `user_roles` row, shelter `ab3ecaac…`)
- [x] Data persists: the role and login read back from the database after the run, as above
- [x] Create / edit / delete all exercised: `volunteer --port 3005` exit 0; `volunteer --port 3005 --aal2` exit 0 (at aal2); `--cards run_merch_shop --port 3005 --aal2` exit 0; `--cards run_merch_shop --port 3005 --shelter test-shelter-2` exit 0 (login `…-sd69f66`); `--cards run_merch_shop,website_photos --port 3005` exit 0 (a card set that had never existed: the insert path); `--remove --cards run_merch_shop --port 3005` removed the login and the role **twice** (Lanna and the stale test-shelter-2 row); `--remove --cards run_merch_shop --shelter test-shelter-2 --port 3005` and `--remove --cards run_merch_shop,website_photos --port 3005` removed their own. Both keys read back empty afterwards. The bare `--remove` was **not** run: other streams are live
- [x] Empty state renders sensibly: a card set with no role yet is created (the two-card case above)
- [x] Invalid input is rejected with a readable message: `--cards not_a_card` exits 1 and lists the real card keys
- [ ] Boundary cases — n/a: the only boundary is one row or two per key, and both were run

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | n/a: no page | n/a | n/a |
| exactly `run_merch_shop` | the login is made | one role, on the dev shelter | pass |
| exactly `run_merch_shop`, `website_photos` | the login is made | one new role | pass |
| signed out | n/a: no page | n/a | n/a |

- [ ] Every login above tested — n/a: no page changed; the logins are what the script makes, tested above
- [ ] Blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI
- [ ] Manual — n/a: no UI
- [ ] Translatable strings — n/a: no UI
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console — n/a: no UI
- [ ] Network — n/a: no UI

## 6. Regression

- [x] The pages nearest the change still work: the script's other forms (bare role, `--aal2`, `--shelter`, scoped `--remove`, a bad card key), each run as listed in section 4
- [ ] Shared file checked from a second page — n/a: no shared file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch: sync reported already up to date

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Non-obvious design choices added: `docs/decisions/2026-11-29-dev-signin-cards-shelter-lookup.md` (the stale row is left and no longer matched, and why)
- [ ] `README.md` still accurate — n/a: the README does not describe this script's shelter lookup
- [ ] **Release notes.** — n/a: a developer tool against dev; no shelter user, Admin or product administrator can see it
- [x] Commit messages say why, not just what
- [x] Claims were measured: the two-row cause and the absence of null-shelter rows were read from the dev database before writing them

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — n/a: a dev-only script; nothing deploys it
- [ ] Deployed SHA matches — n/a: nothing is deployed

### On the deployed build

- [ ] Deployed to test — n/a: nothing is deployed
- [ ] Smoke-tested on test — n/a: nothing is deployed
- [ ] Timezone behaviour — n/a: no dates
- [ ] Boundary assertions — n/a: covered in section 4 (one row and two rows per key)
- [ ] Evidence is the tool's actual output — n/a: no deployed evidence
- [ ] Public pages re-checked — n/a: no public page

### Deploy safety

- [ ] Supabase project ref — n/a: nothing is deployed
- [ ] strip-baked-env — n/a: nothing is deployed
- [ ] New secrets — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Migration and reader — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Fresh backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [ ] Rollback position — n/a: revert the commit; the script runs only against dev

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `--cards` died with PGRST116 when its key existed on two shelters | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| — | nothing: no surface a person needs to look at | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-11-29

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: a developer script with no page; nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass
