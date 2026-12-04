# Feature test plan

## Header

| | |
|---|---|
| Feature | front-door-handoff-app: one-time handoff from the shelter chooser straight into a shelter (mint route, exchange route, chooser link) |
| Backlog item | `docs/backlog.md` → #sgnwf (step 4, app half) |
| Branch / worktree | `claude/front-door-handoff-app` @ `C:\Development\Animal_Shelter_front-door-handoff-app` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3001` |
| PR | see PR |
| Tested by / date | Claude / 2026-12-04 |
| Carries a migration? | no (0475 landed in #2063) |
| Tested at SHA | 19b615ca0 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: choosing a shelter in the chooser mints a 30-second single-use token on the product host and the shelter's own address exchanges it for a host-only session, so there is no second sign-in
- [x] Files/areas touched listed: `src/lib/auth/handoff.ts`, `src/app/platform/handoff/route.ts`, `src/app/auth/handoff/route.ts`, `src/app/platform/shelters/page.tsx`, `src/app/login/page.tsx`, `src/lib/public-paths.ts` (+test), both i18n dictionaries, `eslint.config.mjs`, `docs/hard-coded-security-registry.json`, `src/lib/releases.ts`, backlog, decision file
- [x] Cards affected identified: none. No card, role or permission is added or read; a token is minted only for a login already signed in on the product host that holds a role at the shelter (checked by `my_shelters()` and again in SQL). Admin and the adopter exception are untouched; the signed-out public reaches only `/auth/handoff`, which does nothing without a valid token
- [x] Out of scope written down: the mail path (#lnkbr, #snam2), a trial host's own sign-in (#trlgs), attaching an address to trial-1 (#sndpt), and any migration

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in
- [x] `node scripts/gates.mjs` ends with the four exit codes below

```
=== gates: typecheck exited 0 after 100s
=== gates: lint exited 0 after 133s
=== gates: test exited 0 after 62s
=== gates: build exited 0 after 73s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration in this PR
- [ ] Status reviewed — n/a: no migration in this PR
- [ ] Dry-run reviewed — n/a: no migration in this PR
- [ ] Applied to dev — n/a: no migration in this PR (0475 already applied)
- [ ] Re-runnable — n/a: no migration in this PR
- [ ] Existing rows still read — n/a: no migration in this PR
- [ ] Constraints exercised — n/a: no migration in this PR; single use and shelter match are proved by 0475's own harness
- [ ] Down-migration — n/a: no migration in this PR
- [ ] Production apply plan — n/a: no migration in this PR

## 4. Functional checks

- [x] Happy path works end to end: driven Playwright on :3001 minted a token for the dev admin login at the dev shelter and opened `/auth/handoff#t=…` in a fresh signed-out browser with `x-lanna-public-host: test.lannacare.org`; it landed on `/home` signed in as that login, hash cleared, two auth cookies on domain `localhost` only
- [x] Data persists: the session was live after the redirect and the page showed the login's name
- [ ] Create / edit / delete — n/a: the only write is the token row the database function makes
- [ ] Empty state — n/a: a login with no shelters sees the chooser's existing empty text, unchanged
- [x] Invalid input is rejected with a readable message: a second use of the token, an unknown host and a malformed token each landed on `/login?error=handoff` showing "Please sign in." with no auth cookie
- [x] Boundary cases: the mint route for a shelter the login does not hold returned 302 to `/platform/shelters?handoff=not_yours`; no-store and no-referrer present on the mint response

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin (dev-signin) | `/platform/handoff?shelter=<dev shelter>` | 302 to `https://test.lannacare.org/auth/handoff#t=<43 chars>` | as expected |
| admin (dev-signin) | `/platform/handoff?shelter=<zero uuid>` | back to the chooser, no token | as expected |
| signed out | `/auth/handoff` with no token | `/login?error=handoff` | as expected (garbage token case) |

- [x] Every login above tested
- [x] A request that should not succeed is refused server-side: reused, wrong-host and malformed tokens were POSTed directly through the page's own fetch and all refused identically

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav entry
- [ ] Manual updated — n/a: the manual does not describe the chooser's sign-in step (no mention of a second sign-in found)
- [x] Translatable strings go through the dictionary: `login.errors.handoff` and `chooser.handoffFailed`, en and th
- [ ] Mobile viewport — n/a: no new layout; one notice line on the chooser
- [ ] Browser console clean — pending: console not captured in the headless runs
- [ ] Network clean — n/a: the only non-2xx are the intended 302 redirects

## 6. Regression

- [x] Pages nearest the change still work: `/login` rendered with and without `?error=handoff`; the chooser compiled and typechecked
- [ ] Shared file loaded from a second page — n/a: `public-paths.ts` is covered by its own unit test, loaded through the proxy on every request in the driven run
- [x] Nothing merged from main during sync was broken: gates pass after the merge

## 7. Documentation

- [x] Backlog item #sgnwf ticked in `docs/backlog.md` on this branch
- [x] Decision file `docs/decisions/2026-12-04-front-door-handoff-app-half.md` (also answers deliverables 4, 7 and 8)
- [x] `README.md` still accurate
- [x] **Release notes.** `unreleased` in `src/lib/releases.ts` had its Sign-in line reworded: choosing a shelter from the list now takes you straight in
- [x] Commit messages say why
- [x] Claims were measured: the session mechanism (magic-link credential verified server side) was run, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — pending: the real two-host hop (product host to a shelter host in one browser) cannot run on `next dev`, which resolves the shelter from DEV_SHELTER_ID; needs the deployed test host
- [ ] Timezone behaviour — n/a: only a 30-second lifetime enforced by the database clock
- [ ] Boundary assertions — n/a: the expiry boundary is asserted in 0475's harness
- [ ] Evidence is unedited tool output — n/a: gate lines pasted from the run
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Deploy project line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none added (uses the existing service-role key)
- [ ] Migration with code — n/a: no migration here; 0475 is already applied to production before or with this release (release manager to confirm with `--status --env production`)
- [ ] Production dry-run — n/a: no migration here
- [ ] Backup — n/a: no migration here
- [ ] Apply plan — n/a: 0475 only, as above
- [ ] Rollback position — n/a: pure code; revert the commit, the table is unused when nothing mints

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none | n/a |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Click a shelter in the chooser on the product host and land signed in on the shelter's own address with no second sign-in | test.lannacare.org after deploy |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-04

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: row 1 above

Manual verification by: pending: row 1 above

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is committed with the branch
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: at release
