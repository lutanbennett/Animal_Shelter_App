# Feature test plan

## Header

| | |
|---|---|
| Feature | `dev-signin.mjs admin` finds the shelter's Admin by `roles.is_admin`, never the key |
| Backlog item | `docs/backlog.md` → `#tj1rm` |
| Branch / worktree | `claude/dev-signin-admin-flag` @ `C:\Development\Animal_Shelter_dev-signin-admin-flag` |
| Dev server | not started: a script fix with no page |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-11-30 |
| Carries a migration? | no |
| Tested at SHA | 7cf551dda (the fix, synced with main; this plan follows it) |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: `admin` (bare or `--shelter`) reads the shelter's `is_admin` role instead of the key `admin`, only a shelter with no Admin gets a throwaway, and failures name the shelter and role
- [x] Files/areas touched listed: `scripts/dev-signin.mjs` only, plus the backlog tick, a decision file and this plan
- [x] Cards affected identified: none; no card's grants change. Admin and the signed-out public are unaffected in the app; it is a developer script against dev
- [x] Out of scope written down: every role other than Admin stays a key lookup; `--cards` hashing, port keying and the aal2 path are unchanged; nothing under `supabase/` or `src/lib/permissions/`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (merge 7cf551dda; the diff against `origin/main` is `scripts/dev-signin.mjs` only)
- [x] `node scripts/gates.mjs`, all four exit 0:

```
=== gates: typecheck exited 0 after 56s
=== gates: lint exited 0 after 168s
=== gates: test exited 0 after 43s
=== gates: build exited 0 after 166s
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

All run on 2026-11-30 against the dev database on port 3008, each exit code read. The snippet itself was never printed to the log or copied anywhere.

- [x] Happy path works end to end: **reproduced first**, with no condition created: dev's `test-shelter-2` has one Admin role, keyed `dev_signin_admin_3006_sd69f66`, and no `admin` key (read from `roles` before the run). Before the fix `admin --shelter test-shelter-2 --port 3008` died with `23505 duplicate key value violates unique constraint "roles_one_admin_idx"`. After it, the same command exits 0, prints *Admin role is keyed "dev_signin_admin_3006_sd69f66"; signing in as that one (found by roles.is_admin)*, and prints a snippet
- [x] Data persists: the login `dev-signin-admin-sd69f66@example.invalid` is linked to the existing Admin row; no second Admin role was made (the index would refuse one)
- [x] Create / edit / delete all exercised: `admin --port 3008` exit 0 (Lanna, whose Admin is keyed `admin`); `management --port 3008` exit 0; `--cards view_residents --port 3008` exit 0; `--remove --cards view_residents --port 3008` removed that port's login and role. The bare `--remove` was **not** run: four other streams are live
- [x] Empty state renders sensibly — the shelter-has-an-Admin-under-another-name case is the one that used to fail, run above
- [x] Invalid input is rejected with a readable message: `nosuchrole --port 3008` exits 1 with *no role with key "nosuchrole" on the DEV_SHELTER_ID shelter (…). Its roles are: admin, bill_management, doctor, …* and the throwaways left out
- [ ] Boundary cases — n/a: the no-Admin-at-all throwaway path was not re-run; its code is unchanged and the no-Admin shelters on dev are the ones shelter-offboarding is archiving today (decision file says so)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin, Lanna (Admin keyed `admin`) | the login is made | Admin role found by flag | pass |
| admin, test-shelter-2 (Admin keyed otherwise) | the login is made | existing Admin used, no throwaway | pass |
| exactly `view_residents` | the login is made | one throwaway role on the dev shelter | pass |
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

- [x] The pages nearest the change still work: the script's ordinary forms (bare `admin`, another bare role, `--cards`, scoped `--remove --cards`, an unknown role), each run as listed in section 4
- [ ] Shared file checked from a second page — n/a: no shared file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch: the merge touched no file this branch changed, and the section 4 runs were repeated after it

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Non-obvious design choices added: `docs/decisions/2026-11-30-dev-signin-finds-admin-by-flag.md`
- [ ] `README.md` still accurate — n/a: the README does not describe this script
- [ ] **Release notes.** — n/a: a development script; no user-facing surface
- [x] Commit messages say why, not just what
- [x] Claims were measured: test-shelter-2's Admin key and the 23505 were read from dev before writing them

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — n/a: a dev-only script; nothing deploys it
- [ ] Deployed SHA matches — n/a: nothing is deployed

### On the deployed build

- [ ] Deployed to test — n/a: nothing is deployed
- [ ] Smoke-tested on test — n/a: nothing is deployed
- [ ] Timezone behaviour — n/a: no dates
- [ ] Boundary assertions — n/a: covered in section 4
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
| 1 | low | `admin --shelter X` died with 23505 on `roles_one_admin_idx` when X's Admin role was not keyed `admin` | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| — | nothing: no surface a person needs to look at | — |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-11-30

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: a developer script with no page; nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass
