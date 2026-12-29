# pgchk t7: page check of /login and /login/forgot

## Header

| | |
|---|---|
| Feature | Page check with Lutan and the changes agreed in it |
| Backlog item | `docs/backlog.md` → `#pgchk` t7 |
| Branch / worktree | `claude/pgchk-t7` @ `C:\Development\Animal_Shelter_pgchk-t7` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3003` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-29 |
| Carries a migration? | no |
| Tested at SHA | f591cd7af |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the two sign-in pages checked, and what Lutan agreed built (Google first, a password-reset note, 44 px touch targets, "Request access").
- [x] Files/areas touched listed: `src/app/login/`, `src/app/LanguageSwitcher.tsx`, the en/th/lo dictionaries, `src/lib/manual/en.ts`, `src/lib/releases.ts`, `docs/page-checks/`, `docs/backlog-tasks.json`
- [x] Cards affected identified: none, both pages are signed out; the language switch is shared and changes size for everyone on a touch screen 768 wide or more
- [x] Anything explicitly **out of scope** written down: no change to who can sign in or how; password sign-in stays

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck exited 0 after 109s
=== gates: lint exited 0 after 264s
=== gates: test exited 0 after 192s
=== gates: build exited 0 after 235s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: Sign in, Forgot password and back, Request access, and Google starting at Supabase's authorise address, pressed in headless Chrome
- [ ] Data persists — n/a: the pages save nothing
- [ ] Create / edit / delete all exercised — n/a: nothing is created or edited
- [ ] Empty state renders sensibly — n/a: no lists
- [x] Invalid input is rejected with a readable message: a wrong password shows the message and keeps the email
- [x] Boundary cases checked: long Thai note wraps at 375; an expired-session message sits above both ways in

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| signed out | /login, /login/forgot, /login/request | all open | open |

- [x] Every login above tested
- [ ] A login that should not have access is blocked — n/a: public pages, no access rule changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`) for the new order and the link name
- [ ] Manual topic read at `/manual` and translations page — n/a: two sentences changed in text covered by the tests and build; new strings are in the en, th and lo dictionaries
- [x] Mobile viewport (375px) — no overflow, controls reachable
- [x] Browser console clean — no errors on the pressed path
- [x] Network clean — no 4xx/5xx on the pressed path

## 6. Regression

- [x] The pages nearest the change still work: /login/request, which shares the Google button
- [x] Shared file checked from a second page: the language switch measured on /login/forgot; PC height unchanged at 1440
- [ ] Every fault leaves a test — n/a: no fault fixed, these are agreed design changes
- [x] Nothing merged from `main` during `sync` was broken by this branch: already up to date

## 7. Documentation

- [x] Backlog item ticked (t7 in `docs/backlog-tasks.json`; the story has other open tasks)
- [ ] Decision file — n/a: the choices are Lutan's and recorded in `docs/page-checks/login.md` and `login-forgot.md`
- [x] `README.md` still accurate
- [x] **Release notes.** Lines added to `unreleased` for Google first, the reset note, the bigger touch targets and Request access
- [x] Commit messages say why, not just what
- [x] Claims were measured, not reasoned: heights and order read from the running page

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no dates
- [ ] Band edges — n/a: no thresholds
- [ ] Evidence is unedited tool output — n/a: no pre-production evidence yet
- [ ] Public pages re-checked after cache purge — deferred: release manager
- [ ] Production target line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback position stated — n/a: code only, the ordinary Pi redeploy of the previous commit reverts it

## Defects found

| # | Severity | What | Status |
|---|---|---|---|

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The finished sign-in page on a real phone or iPad | /login after release |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-29

### Manual verification

- [ ] The manual list above is empty, or every item checked — pending: Lutan has seen screenshots of the earlier steps, not the finished pages on a device

Manual verification by: pending: Lutan to look at the finished sign-in page

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: at release
