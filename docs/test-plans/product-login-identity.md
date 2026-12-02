# Feature test plan — product-login-identity

## Header

| | |
|---|---|
| Feature | The product host's sign-in carries the product's identity (CooperJaidee, product logo); a request naming no shelter no longer falls back to Lanna's name |
| Backlog item | `docs/backlog.md` → **#cjlgn** (left open: production rows still to detach) |
| Branch / worktree | `claude/product-login-identity` @ `C:\Development\Animal_Shelter_product-login-identity` |
| Dev server | `http://localhost:3026` |
| PR | n/a: not yet — the PR does not exist at this commit |
| Tested by / date | Claude / 2026-12-02 |
| Carries a migration? | no |
| Tested at SHA | `efe52c4bd` |

## 1. Scope and risk

- [x] Change is described in one sentence — a request with no shelter shows "CooperJaidee" and the product logo on the sign-in pages, and dev's two cooperjaidee.org host rows belong to nobody
- [x] Files/areas touched listed — `src/lib/shelter-settings.ts`, `src/lib/shelter-names-default.ts`, `src/lib/login-identity.ts`, `src/app/login/{page,forgot/page,request/page}.tsx`, a test, a decision file, backlog line; dev data: two `shelter_hosts` rows set NULL
- [x] Cards affected identified — none: no access rule changed; Admin and the signed-out public see only a heading and logo
- [x] Out of scope written down — any auth provider setting, production data and deploy, migrations, themes, other PLATFORM_KEEPS pages

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` ends `gates: typecheck=0 lint=0 test=0 build=0`, pasted from this run:

```
=== gates: typecheck exited 0 after 64s
=== gates: lint exited 0 after 687s
=== gates: test exited 0 after 86s
=== gates: build exited 0 after 461s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no schema change; dev rows re-read after the update
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration; the two rows can be set back to Lanna's id
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — driven on port 3026: with no shelter `/login` h1 is CooperJaidee with the product logo, tab title CooperJaidee; Lanna reads Lanna Care for Animals with `/lca-logo.jpg`; test-shelter-2 reads Test Shelter 2
- [x] Data persists — n/a in effect: the host rows were read back with NULL after the update
- [ ] Create / edit / delete — n/a: no feature data
- [ ] Empty state — n/a: no list
- [ ] Invalid input — n/a: no input changed
- [ ] Boundary cases — n/a: the no-shelter and shelter cases are the two sides, both read

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| signed out | `/login`, `/login/forgot`, `/login/request` | public, unchanged | reached |
| any signed-in login | n/a | n/a | n/a: no access rule changed |

- [x] Every login above tested — signed out only
- [ ] A login that should not have access is blocked — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [ ] Manual — n/a: no manual topic describes the heading
- [ ] Translatable strings — n/a: no strings added; `{shelter}` token unchanged
- [ ] Mobile viewport — n/a: layout unchanged, only the image source
- [x] Browser console clean — no error seen on the driven load
- [ ] Network clean — n/a: only static assets

## 6. Regression

- [x] Pages nearest the change still work — `/login/forgot` and `/login/request` loaded with the product logo and tab title
- [ ] Shared file touched checked — n/a: root layout reads the same helper; its title read CooperJaidee with no shelter and the shelter's name otherwise
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates ran after the sync

## 7. Documentation

- [ ] Backlog item ticked — n/a: left open on purpose, retitled; production rows still wrong until his press
- [x] Non-obvious design choices in `docs/decisions/` — `2026-12-02-product-login-identity.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: production's host rows are unchanged until Lutan detaches them, so a note would not be true on the day it ships
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned** — headings read from the served HTML

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — n/a: no deploy needed; proved on `next dev`
- [ ] Smoke-tested on `test.lannacare.org` — n/a: proved on port 3026; test's own host mapping is unchanged
- [ ] Timezone-sensitive behaviour — n/a: no dates
- [ ] Boundary or banding change — n/a: no threshold
- [ ] Evidence pasted is the tool's actual output — n/a: the gates block is the run's own lines
- [ ] Public pages re-checked — n/a: public site untouched

### Deploy safety

- [ ] `deploy: production` line read — n/a: no deploy
- [ ] `strip-baked-env` seen — n/a: no deploy
- [ ] New secret/env var in production — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Migration and code? — n/a: no migration
- [ ] Production `--dry-run` — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — n/a: revert the commit; set the two dev rows back to Lanna's shelter id if wanted

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | `namesFromRow` still falls back per field to Lanna for a shelter with a null display name | deferred to backlog — for the planner to file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Read and detach production's `cooperjaidee.org` and `www.` host rows (steps in the decision file), after a release ships this | production console |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-02

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan, production host detach

Manual verification by: pending: Lutan, production host detach

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
