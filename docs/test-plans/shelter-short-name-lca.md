# Feature test plan — shelter-short-name-lca

## Header

| | |
|---|---|
| Feature | The code's default short name becomes `LCA`, matching the stored value; the check script now compares against that same literal |
| Backlog item | `docs/backlog.md` → `#shnm8` (ticked) |
| Branch / worktree | `claude/shelter-short-name-lca` @ `C:\Development\Animal_Shelter_shelter-short-name-lca` |
| Dev server | not started — no screen changes, only a mail subject and a script |
| PR | pending: number known once opened |
| Tested by / date | Claude / 2026-12-03 |
| Carries a migration? | no |
| Tested at SHA | 55b51aa6e |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — `DEFAULT_SHELTER_NAMES.shortName` moves from `Lanna Care` to `LCA`; `displayName` untouched
- [x] Files/areas touched listed — `src/lib/shelter-names-default.ts`, `scripts/check-shelter-settings.mjs`, `src/lib/release-mail.test.mjs`, `src/lib/releases.ts`, `docs/backlog.md`. `src/lib/release-mail.ts` was read: it takes the names as an argument, so nothing needed there
- [x] Cards affected identified — none; no access changes. Admins notice the release-email subject only. Signed-out public unaffected
- [x] Anything explicitly **out of scope** written down — the `UNPOPULATED` finding (populator never run), any production write, `#snam2`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — see PR body; branch is one commit from `origin/main` at creation
- [x] `node scripts/gates.mjs` ends with the gates line:

```
=== gates: typecheck exited 0 after 38s
=== gates: lint exited 0 after 410s
=== gates: test exited 0 after 138s
=== gates: build exited 0 after 157s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — `node --test src/lib/release-mail.test.mjs`: 4 pass (the first gates run also caught `calendar-notice.test.mjs` expecting the old name; fixed and re-run clean); subject reads `LCA release 1.2.0: T`
- [ ] Data persists — n/a: nothing is stored; the stored value was already `LCA`
- [ ] Create / edit / delete — n/a: no UI surface
- [ ] Empty state — n/a: no UI surface
- [ ] Invalid input — n/a: no input
- [ ] Boundary cases — n/a: a string literal

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | release email subject | reads `LCA release …` | n/a: mail built by `deploy.mjs` on the deploying machine, no login involved |
| signed out | nothing | unchanged | n/a: no page changed |

- [ ] Every login above tested — n/a: no page or access rule changed
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: none
- [ ] Manual — n/a: no screen changed
- [ ] Translatable strings — n/a: none added
- [ ] Mobile viewport — n/a: no UI surface
- [ ] Browser console — n/a: no UI surface
- [ ] Network — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — other readers of `DEFAULT_SHELTER_NAMES.shortName` (`calendar-notice.test.mjs`, `cron-names-own-shelter.test.mjs`, `product-names.test.mjs`) run in the test gate
- [ ] Shared file touched checked from a second page — n/a: no shared UI file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates ran on this tree

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [ ] Decisions file — n/a: the decision is Lutan's, already recorded on the item (2026-12-03); no design choice beyond it
- [x] `README.md` still accurate
- [x] **Release notes.** `unreleased` gained an admin-tagged line about the release-email subject
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned** — the subject text comes from the test run and the check script's own output

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: no date derived
- [ ] **Boundary or banding change** — n/a: none
- [ ] **Evidence pasted is the tool's actual output, unedited** — deferred: release manager
- [ ] Public pages re-checked after a cache purge — n/a: public site reads none of this

### Deploy safety

- [ ] `deploy:` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code that reads it? — n/a: no migration
- [ ] Production dry-run — n/a: no migration

### Rollback

- [ ] Rollback stated — n/a: revert the one literal; the stored value never changed

## Defects found

None.

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | pending: the production read `node scripts/check-shelter-settings.mjs --env production` (bare) should no longer print `NAME DIFFERS`; `UNPOPULATED` stays by design. This worktree has no `.env.deploy.production` and copying it from the main checkout was refused, so it was not run here. On `--env test` (dev database, stored `Lanna Care`) it prints `NAME DIFFERS`, as it should, since that database holds a different value. | main checkout |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-03

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: item 1, the production read

Manual verification by: pending: the production read in the list above

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
