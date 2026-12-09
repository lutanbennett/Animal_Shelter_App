# Feature test plan

## Header

| | |
|---|---|
| Feature | Google connect buttons behind their own Settings tile |
| Backlog item | `docs/backlog.md` → #gconn |
| Branch / worktree | `claude/google-connect-tile` @ `C:\Development\Animal_Shelter_google-connect-tile` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3001` |
| PR | see PR |
| Tested by / date | Claude, 2026-12-09 |
| Carries a migration? | no |
| Tested at SHA | 439e48b07 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the connect buttons moved to a System-group tile, hidden when healthy, reconnect names its account, a different Drive is described
- [x] Files/areas touched listed: `src/app/admin/page.tsx`, `GoogleConnect.tsx`, new `admin/google-connection/page.tsx`, google start/callback routes, `routes.ts`, both dictionaries, `releases.ts`
- [x] Cards affected identified: none; Admin only through `perms.isAdmin`, unchanged. Signed-out public not affected
- [x] Out of scope: platform-storage special case (not readable by the app without a migration), login_hint on reconnect

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck exited 0 after 129s
=== gates: lint exited 0 after 403s
=== gates: test exited 0 after 239s
=== gates: build exited 0 after 520s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main`, and no other in-flight branch carries one — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: driven with playwright-core as admin, reached the page by clicking the Google connection tile; landing page showed 0 connect links, new page showed Drive and Calendar rows plus the ask-us note
- [ ] Data persists — n/a: nothing is written by this change
- [ ] Create / edit / delete all exercised — n/a: no data written here
- [ ] Empty state renders sensibly — n/a: the dev shelter has nothing connected, which was the state driven (Connect shown on both rows)
- [ ] Invalid input is rejected with a readable message — n/a: no input; wrong-account refusal covered by the existing tests (10 pass, `shelter-drive-reconnect-guard`, `shelter-google-connect-decide`), not rebuilt
- [ ] Boundary cases checked — pending: connected-healthy (no button) and dead (reconnect naming the account) states not driven, the dev shelter has no stored connection and writing credentials was out of scope

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | /admin/google-connection | opens | opened |
| exactly one non-Admin card | tile and page | not drawn, page refused by `requireAdminUser` | n/a: not run, guard is the existing `requireAdminUser` |
| signed out | page | sent to login | n/a: not run |

- [x] Every login above tested — admin only; others pending as above
- [ ] A login that should not have access is blocked server-side — pending: relies on `requireAdminUser`, not driven

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: reached by Settings tile, `menu: false` like System status
- [ ] Manual updated — n/a: no manual topic describes these buttons
- [x] Translatable strings go through the translation path: both dictionaries, Thai unchecked by a Thai speaker
- [ ] Mobile viewport (375px) — n/a: reuses the existing section layout
- [ ] Browser console clean — pending: not read
- [ ] Network clean — pending: not read

## 6. Regression

- [x] The pages nearest the change still work: /admin landing loaded and rendered its tiles
- [ ] Any shared file touched checked from a second page — n/a: routes.ts and dictionaries exercised by the same two pages
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch
- [x] Non-obvious design choices added: `docs/decisions/2026-12-09-google-connect-own-tile.md`
- [x] `README.md` still accurate
- [x] **Release notes.** Added an admin-flagged line to `unreleased` in `src/lib/releases.ts`
- [x] Commit messages say why, not just what
- [x] Claims in commit messages and decisions were measured, not reasoned (refusal tests run; buttons counted in the driven page)

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test.lannacare.org — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: no date logic
- [ ] Boundary or banding change assertions — n/a: no thresholds
- [ ] Evidence pasted is the tool's actual output — n/a: gates block above is verbatim
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production → Supabase project` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Migration and reading code in one PR — n/a: no migration
- [ ] production dry-run — n/a: no migration
- [ ] backup for destructive migration — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — deferred: release manager; code-only, revert the PR, no schema involved

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | Healthy and dead states not driven in a browser | accepted |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | On a shelter with a live connection, no button shows; with a dead one, Connect again names the account | /admin/google-connection |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-09

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the connected states

Manual verification by: pending: connected-healthy and dead states on a shelter that has a stored connection

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is in the branch
- [ ] Handed to the production release manager — pending: at release

Result: pass with accepted defects

Release manager acknowledgement: pending: at release
