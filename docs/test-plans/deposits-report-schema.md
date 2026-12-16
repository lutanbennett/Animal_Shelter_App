# Feature test plan


---

## Header

| | |
|---|---|
| Feature | Database function for the open-deposits report |
| Backlog item | `docs/backlog.md` → `#bdpst` t4 |
| Branch | `claude/deposits-report-schema` |
| Carries a migration? | yes, 0548 |

## 1. Scope and risk

- [x] One new read-only function, `open_deposits()`, in `supabase/migrations/0548_open_deposits.sql`; the draft file is removed
- [x] Asks `reports.expenses` at read; held by the View expenses card. Admin bypasses; signed out has no execute grant

## 2. Automated gates

- [ ] gates.mjs locally — n/a: one SQL function, no screen or code change in this PR; CI runs the gates on this head
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit

## 3. Schema and data

- [x] Number is one above main's highest, no other open PR carries one
- [x] Dry run on dev, with a temporary block calling the function as the dev admin inside the rolled-back transaction: ok
- [x] Re-runnable (`create or replace`, revoke then grant)
- [ ] Constraints and defaults harness — n/a: no constraint or default changes
- [x] Reading real rows is proved after apply, in the app PR's driven proof
- [ ] Down-migration — n/a: additive read-only function; drop it if ever unwanted
- [x] Production apply plan: `apply-migrations.mjs --env production` for 0548, before the deploy that carries the report

## 4-7. Functional, cross-cutting, regression, documentation

- [ ] Functional, access matrix, mobile and console checks — n/a: one SQL function, no screen or code change in this PR; done in the app PR
- [ ] **Release notes.** — n/a: one SQL function, no screen or code change in this PR
- [ ] Backlog tick — n/a: the app PR ticks t4

## 8. Pre-production gate

- [ ] Applied to production before the deploy — deferred: release manager

## Sign-off

Automated checks by: Claude  Date: 2026-12-16

Manual verification by: n/a: nothing to look at

### Result

- [x] No open defects

Result: pass
