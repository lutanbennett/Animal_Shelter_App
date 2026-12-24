# Feature test plan


---

## Header

| | |
|---|---|
| Feature | One-off vaccines can be saved |
| Backlog item | `docs/backlog.md` → `#imone` t1 + t2 |
| Branch | `claude/imone-one-off-vaccines` |
| Tested at SHA | 1f802dcaa |
| Carries a migration? | yes, 0619 |

## 1. Scope and risk

- [x] `0619_one_off_vaccines.sql` drops NOT NULL on `immunization_types.interval_months`; `interval_months_positive` kept for non-null values
- [x] Readers audited: views `immunization_next_due`, `vaccination_due` already treat null as never due; TypeScript readers already handle null; no code change needed

## 2. Automated gates

- [x] gates.mjs locally — see PR body for the four exit codes
- [ ] CI green on the PR — n/a: not yet, the PR does not exist at this commit

## 3. Schema and data

- [x] Number is one above main's highest (check-migration-numbers ok)
- [x] Dry run on dev ok, then applied to dev
- [x] Re-runnable (drop not null is idempotent)
- [ ] Constraints and defaults harness — n/a: the only change drops a constraint; the positive check is unchanged
- [x] Driven proof on dev: Admin created a type with a blank interval (saved, interval null); a dose recorded on a resident shows given, next due empty, not overdue in `vaccination_due`
- [ ] Down-migration — n/a: re-adding NOT NULL would fail once a one-off type exists
- [x] Production apply plan: `apply-migrations.mjs --env production` for 0619

## 4-7. Functional, cross-cutting, regression, documentation

- [x] Functional: create form saves a one-off type; due views show it given and never due
- [ ] Access matrix and mobile — n/a: no screen or permission change
- [x] **Release notes.** `unreleased` gained a line
- [x] Backlog tick: `#imone` ticked and its tasks removed

## 8. Pre-production gate

- [ ] Applied to production before the deploy — deferred: release manager

## Sign-off

Automated checks by: Claude  Date: 2026-12-24

Manual verification by: n/a: driven proof only, no one has looked at the screen

### Result

- [x] No open defects

Result: pass
