# Feature test plan

## Header

| | |
|---|---|
| Feature | The sign-in page stops saying an administrator was told; Request access renamed |
| Backlog item | `docs/backlog.md` → #acreq (t2, t4) |
| Branch / worktree | `claude/access-request-message` @ `C:\Development\Animal_Shelter_access-request-message` |
| Dev server | `http://localhost:3007` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-13 |
| Carries a migration? | no |
| Tested at SHA | 3b65701df |

## 1. Scope and risk

- [x] Change is described in one sentence: the no-role refusal and the how-to page stop promising anybody was told and give the shelter's contact email
- [x] Files/areas touched listed: `src/app/login/page.tsx`, `src/app/login/request/page.tsx`, `en.ts`, `th.ts`, `manual/en.ts`, `releases.ts`, one test
- [x] Cards affected identified: none; the pages are reached by signed-out visitors
- [x] Out of scope written down: t3 (Add person attaching an existing login)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate 0:

```
=== gates: typecheck exited 0 after 70s
=== gates: lint exited 0 after 193s
=== gates: test exited 0 after 151s
=== gates: build exited 0 after 368s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows still read — n/a: no migration
- [ ] Constraints harness — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end (`/login?error=no_role` and `/login/request` read in headless Chrome, English and Thai; the callback redirect itself was not driven)
- [ ] Data persists — n/a: nothing is saved
- [ ] Create / edit / delete — n/a: nothing is saved
- [x] Empty state renders sensibly (no contact email: unit test on both dictionaries)
- [ ] Invalid input — n/a: no input added
- [x] Boundary cases checked (undefined and empty email)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| signed out | /login, /login/request | new wording | pass |

- [ ] Every login above tested — n/a: only signed-out pages changed, tested as signed out
- [ ] A blocked login is blocked server-side — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: none changed
- [x] Manual updated (`src/lib/manual/en.ts`)
- [x] Translatable strings go through the dictionaries, both read on screen
- [ ] Mobile viewport (375px) — n/a: text-only change in existing layout; read at 420px
- [ ] Browser console clean — n/a: no client code changed
- [ ] Network clean — n/a: no new requests from the browser

## 6. Regression

- [x] The pages nearest the change still work: `/login`, `/login/request`
- [ ] Shared files checked from a second page — n/a: only login strings and one manual topic changed; typecheck and build cover the rest
- [x] Nothing merged from `main` during `sync` was broken (gates above ran after sync)

## 7. Documentation

- [x] Backlog tasks `acreq.t2` and `acreq.t4` ticked; t3 stays open
- [x] Decision file `docs/decisions/2026-12-13-access-request-wording.md`
- [ ] `README.md` still accurate — n/a: it does not quote these strings
- [x] **Release notes.** Line added to `unreleased`
- [x] Commit messages say why
- [x] Claims measured: no mail is sent per `docs/decisions/2026-09-28-waiting-access-requests-a-count-on-system-status-and-a-task.md`

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: nothing depends on time
- [ ] Boundary band assertions — n/a: no threshold changed
- [ ] Evidence is unedited output — n/a: no table of results pasted beyond the gates output
- [ ] Public pages re-checked after cache — n/a: no public content page changed
- [ ] Production ref line read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secret/env var — n/a: none
- [ ] Migration before deploy — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [x] Rollback position: redeploy the previous SHA; no schema or data

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | minor | The request page's steps also said the request had been sent and would be approved | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-13

### Manual verification

- [ ] The manual list above is empty — n/a: nothing is left for a person; the Thai wording is flagged as unread by a Thai speaker in the release note

Manual verification by: n/a: the manual list is empty

### Result

- [x] Open defects are fixed or accepted
- [ ] Checklist pasted into the PR — n/a: the PR does not exist at this commit
- [x] Handed to the production release manager (merged to main for the next release)

Result: pass

Release manager acknowledgement: pending: release time
