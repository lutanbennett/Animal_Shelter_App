# Feature test plan: signin-link-any-browser

## Header

| | |
|---|---|
| Feature | Emailed sign-in link works in any browser; a failed return no longer names Google |
| Backlog item | `docs/backlog.md` → #lnkbr |
| Branch / worktree | `claude/signin-link-any-browser` @ `C:\Development\Animal_Shelter_signin-link-any-browser` |
| Dev server | http://localhost:3008 |
| PR | see PR |
| Tested by / date | Claude, 2026-12-04 |
| Carries a migration? | no |
| Tested at SHA | 23c9a13b0 |

## 1. Scope and risk

- [x] Change is described in one sentence: the emailed link is verified by token hash on /auth/confirm so it works in any browser, and a return with no provider cookie says "didn't complete" instead of naming Google
- [x] Files touched: src/app/auth/confirm (new), src/app/auth/callback, src/lib/auth/{complete-sign-in,auth-mail,sign-in-providers}.ts, send-email route, login page, dictionaries, public-paths
- [x] Cards affected: none; no card grants or denies anything here. Signed-out public reaches /auth/confirm (public path); admin unaffected
- [x] Out of scope: registering the Send Email hook (dashboard), the typed 8-digit code, production

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged in cleanly
- [x] `node scripts/gates.mjs` closing lines:

```
=== gates: typecheck exited 0 after 69s
=== gates: lint exited 0 after 120s
=== gates: test exited 0 after 68s
=== gates: build exited 0 after 203s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on main — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path: a link minted with the admin API, opened in a brand-new browser context with an empty cookie jar, signed in and landed on /admin (driven, playwright-core, dev)
- [x] Data persists: session cookies were set by the verify route (auth-token cookies present)
- [ ] Create / edit / delete — n/a: no stored data
- [ ] Empty state — n/a: no list
- [x] Invalid input: reusing the spent link went to /login?error=email_link; a callback with no provider cookie went to /login?error=signin with the generic message
- [ ] Boundary cases — n/a: token validity is Supabase's; wrong type or missing hash redirects to the same error (unit-checked by reading, not driven)

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | /auth/confirm with a valid link | signed in | landed /admin |
| signed out | /auth/confirm with a spent link | /login?error=email_link | as expected |

- [x] Every login above tested
- [ ] A login that should not have access is blocked server-side — n/a: the route grants nothing; a login with no user_roles row is signed out by the shared completeSignIn exactly as the callback did

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav
- [ ] Manual updated — n/a: no feature page; login wording only
- [x] Translatable strings go through the dictionaries (English and Thai added)
- [ ] Mobile viewport — n/a: no layout change
- [ ] Browser console clean — pending: not read during the driven run
- [ ] Network clean — pending: not read during the driven run

## 6. Regression

- [x] Nearest pages: /login?error=signin rendered; /auth/callback still reached and answered
- [ ] Shared file touched checked from a second page — n/a: public-paths.ts gained one entry; /login loaded through the proxy in the driven run
- [x] Nothing merged from main during sync was broken (gates pass)

## 7. Documentation

- [x] Backlog item annotated in docs/backlog.md on this branch (not ticked: live only after the hook is registered)
- [x] Decision file docs/decisions/2026-12-04-signin-link-any-browser.md
- [x] README.md still accurate
- [ ] **Release notes.** n/a: the link only works for users once the Send Email hook is registered in the Supabase dashboard (outstanding step, planner's), so no note yet; it goes in the PR that closes that step
- [x] Commit messages say why
- [x] Claims were measured: the any-browser result was driven, not reasoned; the not-live-until-hook claim is read from the hook's own decision file

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no dates
- [ ] Boundary or banding change assertions — n/a: no threshold
- [ ] Evidence is the tool's actual output — n/a: gates block above is pasted unedited
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] deploy line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none added (the hook's two already exist in #2073)
- [ ] Migration ordering — n/a: no migration
- [ ] dry-run production — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback stated — n/a: code only, additive; revert the PR

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | n/a | none found | n/a |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | After the Send Email hook is registered: request a link, open it in a different browser, and confirm it signs in | UAT |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-04

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the UAT delivered-mail proof

Manual verification by: pending: the UAT delivered-mail proof, after the Send Email hook is registered

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: after the PR is open
- [ ] Handed to the production release manager — pending: the release manager has not been handed it yet

Result: pass
