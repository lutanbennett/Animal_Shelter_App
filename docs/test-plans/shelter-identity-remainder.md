# Feature test plan

## Header

| | |
|---|---|
| Feature | shelter-identity-remainder |
| Backlog item | `docs/backlog.md` → #lcalg (partly closed), #hrotx (closed) |
| Branch / worktree | `claude/shelter-identity-remainder` @ `C:\Development\Animal_Shelter_shelter-identity-remainder` |
| Dev server | `http://localhost:3012` |
| PR | see PR |
| Tested by / date | Claude, 2026-12-05 |
| Carries a migration? | no |
| Tested at SHA | tip of the branch before the final sync |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the share picture falls back to the shelter's own logo, else the product mark, and the home defaults stop naming Chiang Mai
- [x] Files/areas touched: `src/lib/site/share.ts`, `src/app/our-work/[id]/page.tsx`, `src/lib/public-paths.ts`, `en.ts`/`th.ts` (home defaults), `releases.ts`
- [x] Cards affected: none; nothing that grants or denies changed. Admin unaffected; the signed-out public sees the new defaults
- [x] Out of scope: donation receipt issuer, `eyebrowPlace`, adopt meta description (found, not fixed, in the decision file)

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — pending: run just before merge; gates below ran 5 commits behind origin/main
- [x] `node scripts/gates.mjs` closing lines:

```
=== gates: typecheck exited 0 after 227s
=== gates: lint exited 0 after 404s
=== gates: test exited 0 after 125s
=== gates: build exited 0 after 393s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised against real rows — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path: on test-shelter-2 with no logo, `/` serves og:image `/cooper-jaidee-icon.svg`, twitter:card `summary`, no "Chiang Mai"
- [ ] Data persists — n/a: nothing is saved by this change
- [ ] Create / edit / delete — n/a: no new write path
- [x] Empty state: a shelter with no logo and no hero is the case proved above
- [ ] Invalid input — n/a: no input
- [ ] Boundary cases — pending: the logo-set share card could not be proved; test-shelter-2 on dev has no photo storage ("Photo storage is not connected"), so the upload stored nothing

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | /admin/website | unchanged | page loads, form unchanged |
| signed out | / | product-mark share card | confirmed by curl |

- [x] Every login above tested
- [ ] A login that should not have access is blocked — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: none added
- [ ] Manual updated — n/a: no user-facing flow changed
- [ ] Translatable strings — n/a: only default wording in the dictionaries changed
- [ ] Mobile viewport — n/a: no layout change
- [ ] Browser console clean — n/a: metadata only; page rendered under a driven session
- [ ] Network clean — n/a: metadata only

## 6. Regression

- [x] Pages nearest the change: `/` and `/admin/website` loaded on test-shelter-2
- [x] Shared file touched (`public-paths.ts`) checked: unit tests in the gates run covered it
- [ ] Nothing merged from `main` during `sync` was broken — pending: sync before merge

## 7. Documentation

- [x] Backlog items ticked/retitled in `docs/backlog.md` on this branch
- [x] Decision file `docs/decisions/2026-12-05-shelter-identity-remainder.md`
- [x] `README.md` still accurate
- [x] **Release notes.** a line was added to `unreleased` in `src/lib/releases.ts` for shelter users
- [x] Commit messages say why
- [x] Claims were measured: the og:image and card values were read from the running server

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: none
- [ ] Boundary assertions — n/a: no threshold or band
- [ ] Evidence pasted is unedited — n/a: gates block above is the tool's own output
- [ ] Public pages re-checked after cache purge — deferred: release manager
- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration with code — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — deferred: release manager; no schema, so a redeploy of the previous build reverts it

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | Logo-set share card not proved: dev test-shelter-2 has no photo storage | deferred to backlog (#lcalg stays open) |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Upload a logo on a shelter that has photo storage and read its share card | /admin/website, then page source of `/` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-05

### Manual verification

Manual verification by: pending: the logo-set share card on a shelter with photo storage  Date: pending

Result: pass
