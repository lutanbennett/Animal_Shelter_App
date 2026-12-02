# Feature test plan

---

## Header

| | |
|---|---|
| Feature | Why Cooper's page does not appear on test (#cprdr): diagnosis and redeploy |
| Backlog item | `docs/backlog.md` → `#cprdr` |
| Branch / worktree | `claude/cooper-page-renders` @ `C:\Development\Animal_Shelter_cooper-page-renders` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3020` |
| PR | opened from this branch |
| Tested by / date | Claude, 2026-12-02 |
| Carries a migration? | no |
| Tested at SHA | 936db7124 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: test served a build older than the photo gate; no code is wrong, the fix is a test redeploy
- [x] Files/areas touched listed: `docs/decisions/2026-12-02-cooper-page-test-ran-the-old-gate.md`, `docs/backlog.md` (#cprdr re-stamped), this plan. No code
- [ ] Cards affected identified — n/a: no code changed; the product site reads no card
- [x] Anything explicitly out of scope written down: production (Lutan's, 0.51.0), the content editor (#pcedt), the test sitemap being empty while product search is closed (by design)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — **four gates, each `<N>` that gate's own exit code, and every `<N>` is `0`.**

```
=== gates: typecheck exited 0 after 97s
=== gates: lint exited 0 after 388s
=== gates: test exited 0 after 81s
=== gates: build exited 0 after 99s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] Status reviewed — n/a: no migration
- [ ] Dry-run reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: locally, `/platform/cooper` 200 and listed in `/platform/about`'s nav, under `next dev` signed in and signed out, under `next dev` with `PLATFORM_HOST=localhost` and no shelter header, and under a local `next build` + `next start` in that shape
- [ ] Data persists — n/a: nothing is written
- [ ] Create / edit / delete — n/a: nothing is written
- [ ] Empty state (no photo row, page stays hidden) — n/a: not re-proved here because no code changed; the photo gate's own tests in `src/lib/platform-seo.test.mjs` cover it, and deleting Lutan's real photo row on the shared dev database to show it would undo his work
- [ ] Invalid input — n/a: no input
- [ ] Boundary cases — n/a: no input

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | `/platform/cooper` locally | 200, listed | 200, listed |
| signed out | `/platform/cooper` locally | 200, listed | 200, listed |

- [x] Every login above tested
- [ ] A login that should not have access is blocked — n/a: a public page, no access to refuse

## 5. Cross-cutting

- [ ] Nav entry — n/a: NavLinks.tsx untouched; the product nav is unchanged code
- [ ] Manual — n/a: nothing a user does changed
- [ ] Translatable strings — n/a: no strings changed
- [ ] Mobile viewport — n/a: no layout changed
- [ ] Browser console — n/a: no client code changed
- [ ] Network — n/a: no requests changed

## 6. Regression

- [ ] Nearest pages — n/a: no code changed
- [ ] Shared file touched — n/a: no shared code file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch (gates above)

## 7. Documentation

- [ ] Backlog item ticked — n/a: not yet true on test; #cprdr is re-stamped waiting:lutan for the one Pi step, with the deploy written down for whoever follows
- [x] Non-obvious design choices added as a new file in `docs/decisions/`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: no code changed; the page itself is #cpstr's change and a test redeploy reaches no shelter user
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decisions were measured, not reasoned.** Every reading in the decision file is a command's output from this session

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: the next session after Lutan removes the root-owned `.next.prev` on the Pi
- [ ] Smoke-tested on test — deferred: the same session, reading `/platform/cooper` back
- [ ] Timezone-sensitive behaviour — n/a: none
- [ ] Boundary or banding change — n/a: none
- [ ] Evidence pasted is the tool's actual output — n/a: only the gates line is pasted, from the run
- [ ] Public pages re-checked after a cache purge — n/a: shelter public pages untouched

### Deploy safety

- [ ] Production ref line — deferred: release manager
- [ ] strip-baked-env line — deferred: release manager
- [ ] New secret/env var — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [ ] Rollback position — n/a: no code to roll back; the failed test deploy left `.next` and `.next.prev` untouched

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | test serves `90370ecc5`, before the photo gate | deferred: redeploy blocked on the Pi step in #cprdr |
| 2 | low | `lanna-care-test` runs as `User=root`, which can leave root-owned files the deploy cannot clear | deferred: for the planner to file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-02

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: nothing for a person to look at until test is redeployed

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: linked from the PR body rather than pasted
- [ ] Handed to the production release manager — n/a: nothing here ships to production

Result: pass with accepted defects

Release manager acknowledgement: n/a: no production change
