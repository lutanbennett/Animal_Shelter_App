# Feature test plan

## Header

| | |
|---|---|
| Feature | Worker bundle re-printed in utf8 without spare spacing (#cfsiz t1) |
| Backlog item | `docs/backlog.md` → #cfsiz (t1 ticked; the item stays open for t2 to t6) |
| Branch / worktree | `claude/cfsiz-letters` @ `C:\Development\Animal_Shelter_cfsiz-letters` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3006` |
| PR | see the PR itself |
| Tested by / date | Claude, 2026-12-26 |
| Carries a migration? | no |
| Tested at SHA | be1857d19 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the deploy re-prints Wrangler's Worker bundle with Thai and Lao letters as utf8 and no spare whitespace; Total Upload 49,170 -> 36,949 KiB.
- [x] Files/areas touched listed: `scripts/deploy.mjs`, `scripts/lib/shrink-worker.mjs`, `docs/` only otherwise
- [x] Cards affected identified: none; no screen, card or permission changes, and the signed-out public sees the same pages
- [x] Out of scope written down: `npm run preview` and a bare `wrangler deploy` do not re-print; the three-copies-of-each-language saving (t2) and the size report (cfsiz-meter)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — all zero:

```
=== gates: typecheck exited 0 after 15s
=== gates: lint exited 0 after 176s
=== gates: test exited 0 after 99s
=== gates: build exited 0 after 96s
gates: typecheck=0 lint=0 test=0 build=0
```
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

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

- [x] Happy path works end to end: test deployed (version 8e9e97d7), `test.lannacare.org` 200, Thai pages render Thai letters
- [ ] Data persists — n/a: no data is written by this change
- [ ] Create / edit / delete all exercised — n/a: no feature, a build step
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected with a readable message — n/a: no input
- [ ] Boundary cases checked — n/a: the re-print changes how text is written, not what it says

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| signed out | `/`, `/login` on test, Thai | Thai text, no escapes | 467 and 101 Thai letters, 0 mojibake, 0 escapes |

- [ ] Every login above tested — n/a: access is untouched, only the signed-out pages could be fetched
- [ ] A login that should not have access is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: no user-visible behaviour
- [ ] Translatable strings go through the translation path — n/a: no strings added
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: not a page change; pages fetched by curl
- [ ] Network clean — n/a: not a page change; both pages returned 200

## 6. Regression

- [x] The pages nearest the change still work: `/` and `/login` on test (200), Thai and Lao cookie
- [ ] Any shared file touched checked from a second page — n/a: no shared source file touched
- [ ] Every fault leaves a test — n/a: no fault fixed; a size change in the deploy script
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked — #cfsiz t1 ticked in `docs/backlog-tasks.json` (item stays open for t2 to t6)
- [x] Non-obvious design choices recorded: `docs/decisions/2026-12-26-worker-bundle-utf8-and-whitespace.md`
- [ ] `README.md` still accurate — n/a: README does not describe the Worker bundle step
- [ ] **Release notes.** n/a: nobody would notice; a smaller upload, same pages
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** Sizes read from `wrangler deploy --dry-run` and the real deploy output

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [x] Deployed to test: `node scripts/deploy.mjs --env test --allow-branch` from this branch, exit 0
- [x] Smoke-tested on `test.lannacare.org` — 200 on the deployed Workers build, Thai letters readable
- [ ] Timezone-sensitive behaviour proved — n/a: no date logic
- [ ] Boundary or banding change assertions — n/a: no boundary logic
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages re-checked after a cache purge — n/a: no public page content changed

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` line seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added

### Migration ordering

- [ ] Migration and reading code in one PR — n/a: no migration
- [ ] `--env production --dry-run` — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated: redeploying a build from before this commit restores the old bundle; nothing in the database changes.

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Lao letters read correctly on a signed-in Management or Admin page (Lao is behind sign-in; the deployed file holds 0.5M Lao letters and no escapes, but no screen was opened) | test.lannacare.org |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-26

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lao on a signed-in page

Manual verification by: pending: Lao letters on a signed-in page of test

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is committed in the PR
- [ ] Handed to the production release manager — n/a: not yet released

Result: pass
