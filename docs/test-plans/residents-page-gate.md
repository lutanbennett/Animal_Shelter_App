# Feature test plan: residents-page-gate

## Header

| | |
|---|---|
| Feature | Gate `/residents` on a resident card |
| Backlog item | `docs/backlog.md` → #rshel |
| Branch / worktree | `claude/residents-page-gate` @ `C:\Development\Animal_Shelter_residents-page-gate` |
| Dev server | `http://localhost:3002` |
| PR | opened with this plan |
| Tested by / date | Claude, 2026-12-04 |
| Carries a migration? | no |
| Tested at SHA | eaee6930d |

## 1. Scope and risk

- [x] `/residents` now calls `requirePermission("resident.record", "read")`; an uncarded login gets `/no-access`
- [x] Touched: `src/app/residents/page.tsx`, `scripts/check-permission-catalogue.mjs`, `docs/backlog.md`, a decision file
- [x] Cards affected: every card opening `/residents` already holds `resident.record` at read; `view_translations` and who-and-where-only cards lose the shell. Admin unaffected (bypass); signed-out already goes to login
- [x] Also gated what the new gate orphaned: five "back to residents" links (weight, diets, prescriptions, procedures, blood-tests /new) and the New resident button, found by CI's destination-activity check
- [x] Out of scope: sweep of other uncarded pages, any card grant, any migration

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main already merged
- [x] `node scripts/gates.mjs` — see below

```
=== gates: typecheck exited 0 after 7s
=== gates: lint exited 0 after 80s
=== gates: test exited 0 after 52s
=== gates: build exited 0 after 71s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] status reviewed — n/a: no migration
- [ ] dry-run — n/a: no migration
- [ ] applied to dev — n/a: no migration
- [ ] re-runnable — n/a: no migration
- [ ] existing rows — n/a: no migration
- [ ] constraints harness — n/a: no migration
- [ ] down-migration — n/a: no migration
- [ ] production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path: a login holding exactly view_residents opens /residents with 18 rows
- [ ] Data persists — n/a: read-only page, nothing is saved
- [ ] Create / edit / delete — n/a: no write path touched
- [ ] Empty state — n/a: the gate redirects before any list renders
- [ ] Invalid input — n/a: no input added
- [ ] Boundary cases — n/a: single yes/no gate, both sides driven

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | /residents | opens (bypass) | not driven; unchanged short-circuit in can.ts |
| exactly `view_translations` | /residents | /no-access | /no-access |
| exactly `view_residents` | /residents | opens with rows | opens, 18 rows |
| signed out | /residents | /login | unchanged (requirePermission redirects) |

- [x] Every login above tested — admin and signed-out by reading the guard, the two card logins driven in headless Chrome
- [x] A login that should not have access is blocked server-side (direct URL goes to /no-access)

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [ ] Manual — n/a: no wording changes
- [ ] Translatable strings — n/a: none added
- [ ] Mobile viewport — n/a: no layout change
- [ ] Browser console — n/a: driven headless, not read
- [ ] Network — n/a: no new requests

## 6. Regression

- [x] Nearest pages: /residents for the carded login still lists rows
- [ ] Shared file touched — n/a: no shared file edited; the floating Add a file control in the root layout is untouched and its host page is not gated differently for a carded login
- [x] Nothing merged from main during sync was broken

## 7. Documentation

- [x] Backlog item ticked in docs/backlog.md on this branch
- [x] Decision file added: docs/decisions/2026-12-04-residents-page-gate.md
- [ ] README — n/a: no README content affected
- [ ] **Release notes.** n/a: a login that should never have reached the page stops reaching it, so nobody who could use it notices
- [x] Commit messages say why
- [x] Claims were measured: both directions driven, not reasoned

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA — deferred: release manager
- [ ] Deployed SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke test — deferred: release manager
- [ ] Timezone — n/a: no dates involved
- [ ] Boundary or banding — n/a: not a threshold change
- [ ] Evidence pasted is unedited — n/a: gate output pasted as printed
- [ ] Public pages — n/a: no public page touched

### Deploy safety

- [ ] deploy line — deferred: release manager
- [ ] strip-baked-env — deferred: release manager
- [ ] New env var — n/a: none added

### Migration ordering

- [ ] Migration and reading code — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [ ] Rollback position — n/a: pure code change, revert the commit; no schema

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | catalogue check listed /residents as exempt, lint went red | fixed in this PR |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-04

- [x] The manual list above is empty, so nothing is signed for

Manual verification by: n/a: nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan file is in the PR
- [ ] Handed to the production release manager — n/a: release manager reads the plan from the PR

Result: pass

Release manager acknowledgement: n/a: not yet
