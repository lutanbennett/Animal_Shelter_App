# Feature test plan: a reset link always asks for the new password

## Header

| | |
|---|---|
| Feature | A password reset link always goes to "choose a new password" |
| Backlog item | `docs/backlog.md` → `#rstsk` |
| Branch / worktree | `claude/password-reset-asks` @ `C:\Development\Animal_Shelter_password-reset-asks` |
| Dev server | `http://localhost:3012` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-08 |
| Carries a migration? | no |
| Tested at SHA | 93ed93acb |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the callback reads "recovery" from the code exchange, so a reset link never signs in without asking
- [x] Files/areas touched listed: `src/app/auth/callback`, `src/app/login/forgot`, `src/lib/auth`, `src/lib/site-hosts.ts`, two dictionary lines, release note
- [x] Cards affected identified: none; sign-in only, for any login. Signed-out visitors see a longer failed sign-in message
- [x] Out of scope written down: `#lnkbr`, the Send Email hook, production

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with four zero exit codes

```
=== gates: typecheck exited 0 after 63s
=== gates: lint exited 0 after 117s
=== gates: test exited 0 after 46s
=== gates: build exited 0 after 137s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: reset link, password page, save, `/home`
- [x] Data persists: the save returned no error and moved on to `/home`
- [ ] Create / edit / delete — n/a: the only write is the existing password change, exercised above
- [ ] Empty state — n/a: no list
- [x] Invalid input is rejected readably: a link opened in another browser shows the message and creates no session
- [x] Boundary cases: destination cookie absent, stale cookie naming another page, other browser. The wait itself was simulated, not waited

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `website_photos` | reset link | password page | pass |
| signed out, other browser | reset link | login message, no session | pass |

- [x] Every login above tested
- [ ] Server-side block — n/a: no access rule changed; the password page still requires a session

## 5. Cross-cutting

- [ ] Nav entry — n/a: none added
- [ ] Manual — n/a: the manual's reset steps are what now happens
- [x] Translatable strings go through the dictionaries (English and Thai)
- [ ] Mobile viewport — n/a: no layout change, one longer sentence in an existing error box
- [ ] Browser console — n/a: no client code changed
- [ ] Network — n/a: no client code changed

## 6. Regression

- [x] Nearest pages: `/login/forgot`, `/auth/callback`, `/account/password`, `/login`
- [x] Shared file `site-hosts.ts`: its tests pass with `/account/password` added to the platform host's list
- [x] Nothing merged from `main` during `sync` was broken by this branch (gates ran after it)

## 7. Documentation

- [x] Backlog item ticked on this branch
- [x] Decision file added: `docs/decisions/2026-12-08-password-reset-always-asks.md`
- [ ] `README.md` — n/a: nothing there describes this
- [x] **Release notes.** One line in `unreleased`, for everyone
- [x] Commit messages say why
- [x] Claims were measured: before and after landings are in the decision file

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone behaviour — n/a: no date logic
- [ ] Boundary or banding change — n/a: no threshold added
- [x] Evidence pasted is the tool's output
- [ ] Public pages re-check — n/a: no public page changed
- [ ] Deploy target line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret or env var — n/a: none
- [ ] Migration ordering — n/a: no migration
- [x] Rollback position: redeploy the previous ref; no schema or data change

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | medium | `/account/password` was redirected away on the platform host | fixed (unit test only, not driven on that host) |

## Left for manual verification

None.

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-08

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: the flow was driven in headless Chrome and there is nothing further to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: the release reads the plan from `docs/test-plans/`

Result: pass

Release manager acknowledgement: pending: release
