# Test plan: header-speed

## Header

| | |
|---|---|
| Feature | The header's reads run together and the logo's file id is kept for a minute |
| Backlog item | `docs/backlog.md` → #hdrsq |
| Branch / worktree | `claude/header-speed` @ `C:\Development\Animal_Shelter_header-speed` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3011` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-13 |
| Carries a migration? | no |
| Tested at SHA | 3b9b110a3 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed: `src/app/AppHeader.tsx`, `src/lib/login-identity.ts`, `src/lib/remembered.ts`, `src/lib/shelter-settings.ts`, `src/app/admin/website/actions.ts`, `src/lib/releases.ts`
- [x] Cards affected identified: none changes what it opens; every signed-in login and the sign-in page get the same header and logo
- [x] Out of scope: the logo route's own speed (#lgcch, #phorg), and the permission and menu reads

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate 0

```
=== gates: typecheck exited 0 after 9s
=== gates: lint exited 0 after 80s
=== gates: test exited 0 after 60s
=== gates: build exited 0 after 49s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end (signed-in pages render the header with the shelter's logo)
- [ ] Data persists — n/a: nothing is written by this change
- [ ] Create / edit / delete all exercised — n/a: no new write; the logo upload action only gained a call that drops the kept id
- [ ] Empty state renders sensibly — n/a: no list or rows
- [ ] Invalid input is rejected — n/a: no input
- [x] Boundary cases checked: expiry, a kept "no logo" and a failed read not being kept (`src/lib/remembered.test.mjs`)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `view_residents` | /residents | no Assistant button, shelter logo | as expected |
| exactly `view_residents`, `assistant` | /residents | Assistant button, shelter logo | as expected |
| admin | header | unchanged, the Admin short-circuit is untouched | n/a: not re-driven |
| signed out | no header | `AppHeader` returns before any read | unchanged code |

- [x] The card logins above tested
- [ ] A login that should not have access is blocked server-side — n/a: no page or action access changed

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: nothing to explain
- [ ] Translatable strings — n/a: no new interface string
- [ ] Mobile viewport — n/a: no markup change
- [ ] Browser console clean — n/a: no client code changed
- [ ] Network clean — n/a: no client requests changed

## 6. Regression

- [x] Nearest pages checked: `/my`, `/residents`, `/my-tasks` rendered signed in
- [x] Shared file (`shelter-settings.ts`) covered by `/residents` rendering the shelter's name and by the test suite
- [x] Nothing merged from `main` during `sync` was broken (gates run after the merge)

## 7. Documentation

- [x] Backlog item ticked on this branch and its tasks removed
- [x] Decision file `docs/decisions/2026-12-13-header-reads-together.md`
- [ ] `README.md` still accurate — n/a: no setup or usage change
- [x] **Release notes.** A line added to `unreleased`, tagged with the two cards that can change the logo
- [x] Commit messages say why
- [x] Claims were measured (figures and how they were taken are in the decision file)

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test.lannacare.org — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: nothing derives a date
- [ ] Boundary or banding change covers both edges — n/a: no threshold users see
- [x] Evidence pasted is the tool's actual output
- [ ] Public pages re-checked — deferred: release manager
- [ ] `deploy: production` ref line read — deferred: release manager
- [ ] `strip-baked-env` line seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback position: redeploy the previous ref; nothing to reverse in data — deferred: release manager

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | A source-reading test still looked for the old `shelterNames` form | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-13

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — n/a: the list is empty

Manual verification by: n/a: nothing to look at; the header is unchanged on screen

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is committed on the PR's branch
- [ ] Handed to the production release manager — pending: the next release picks it up

Result: pass

Release manager acknowledgement: pending: release
