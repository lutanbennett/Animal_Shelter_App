# check-fixes test plan

## Header

| | |
|---|---|
| Feature | Two production checks ask the current question |
| Backlog item | `docs/backlog.md` → #nwsgn (t6), #trsav (t11) |
| Branch / worktree | `claude/check-fixes` @ `C:\Development\Animal_Shelter_check-fixes` |
| Dev server | not started: scripts only, nothing is served |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-18 |
| Carries a migration? | no |
| Tested at SHA | 51d4f34b7 |

## 1. Scope and risk

- [x] Change is described in one sentence: `check-deployed-hosts.mjs` fails production when new sign-ups are allowed or unreadable, and `translations-by-shelter` fails only when the translation view returns another shelter's row
- [x] Files touched: `scripts/check-deployed-hosts.mjs`, `scripts/lib/deployed-hosts.mjs` and its test, `scripts/lib/readonly-checks.mjs`, `scripts/lib/tenancy-catalogue.mjs` (one reason string), backlog files, a decision file
- [ ] Cards affected identified — n/a: operator scripts, no card's behaviour changes and no user surface
- [x] Out of scope: no app code, no migration, no dashboard setting; `src/lib/auth/` untouched

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs`, all four exit 0

```
=== gates: typecheck exited 0 after 90s
=== gates: lint exited 0 after 137s
=== gates: test exited 0 after 162s
=== gates: build exited 0 after 260s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path: `check-production.mjs --env test translations-by-shelter` exits 0; view returned 394 rows, none foreign, with 217 open rows of other shelters in the table
- [x] It can go red: the same SQL with the request claims left unset returned 611 rows, 217 foreign, and `failed` true
- [x] Sign-up rule unit test: production allowed and unreadable fail, shut passes, test and UAT never fail
- [ ] Data persists — n/a: read-only checks
- [ ] Create / edit / delete — n/a: read-only checks
- [ ] Empty state — n/a: no screen
- [ ] Invalid input — n/a: no input
- [x] Boundary cases: a missing `disable_signup` field on production fails; no shelter to ask as fails the translations check

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| operator running a script | the script | n/a | n/a |

- [ ] Every login above tested — n/a: no page, route or card involved
- [ ] Unauthorised login blocked server-side — n/a: no page, route or card involved

## 5. Cross-cutting

- [ ] Nav entry — n/a: no UI
- [ ] Manual — n/a: operator scripts
- [ ] Translatable strings — n/a: no UI strings
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console — n/a: no UI
- [ ] Network — n/a: no UI

## 6. Regression

- [x] `npm test` passes, including `check-production.test.mjs` over every check entry
- [ ] Shared file checked from a second page — n/a: no app file touched
- [x] Nothing merged from `main` during `sync` was broken (gates ran after the merge)

## 7. Documentation

- [x] Backlog items ticked on this branch and their finished tasks removed
- [x] Decision file: `docs/decisions/2026-12-18-checks-ask-the-current-question.md`
- [ ] `README.md` still accurate — n/a: it describes neither check's exit rule
- [ ] **Release notes.** — n/a: operator scripts only, nothing a shelter user or Admin sees changes
- [x] Commit messages say why
- [x] Claims were measured: the dev figures above are from runs made today

## 8. Pre-production gate

- [ ] Tested SHA and deployed SHA — n/a: nothing is deployed, the scripts run from the checkout
- [ ] Deployed build checks — n/a: nothing is deployed
- [ ] Deploy safety — n/a: nothing is deployed
- [ ] Migration ordering — n/a: no migration
- [ ] Run both checks against production from the main checkout — deferred: planner
- [ ] Rollback — n/a: revert the commit, no state changes

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude Sonnet 5.5  Date: 2026-12-18

### Manual verification

- [ ] The manual list is empty — n/a: nothing for a person to look at

Manual verification by: n/a: script-only change

### Result

- [x] No open defects
- [ ] Checklist pasted into the PR — n/a: the file is in the PR
- [ ] Handed to the production release manager — n/a: nothing to deploy

Result: pass

Release manager acknowledgement: n/a: nothing to deploy
